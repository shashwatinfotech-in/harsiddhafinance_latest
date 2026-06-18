from sqlalchemy.orm import Session
from sqlalchemy import func
from decimal import Decimal
from typing import List, Tuple, Optional
from datetime import datetime, timezone
from fastapi import HTTPException
from app.models.loan import Loan
from app.models.customer import Customer
from app.schemas.loan import LoanCreate, LoanUpdate, LoanResponse, DashboardSummaryResponse
from app.services import loan_calculation_service

def generate_loan_number(db: Session) -> str:
    """Generates a sequential loan number like LOAN00001"""
    count = db.query(func.count(Loan.loan_id)).scalar()
    return f"LOAN{(count + 1):05d}"

def _enrich_loan(loan: Loan, customer_name: str, customer_code: str) -> LoanResponse:
    """Calculates all dynamic fields and returns a LoanResponse"""
    current_date = datetime.now(timezone.utc)
    
    # Calculate daily interest
    daily_interest = loan_calculation_service.calculate_daily_interest(
        loan.current_principal_amount,
        loan.annual_interest_rate
    )
    
    # Calculate days running
    days_running = loan_calculation_service.calculate_days_running(
        loan.loan_date,
        current_date
    )
    
    # Calculate interest till today
    interest_till_today = loan_calculation_service.calculate_interest_till_today(
        daily_interest,
        days_running
    )
    
    # Calculate outstanding
    outstanding = loan_calculation_service.calculate_outstanding(
        loan.current_principal_amount,
        interest_till_today
    )
    
    # Calculate current status
    status = loan_calculation_service.calculate_status(
        loan.current_principal_amount,
        interest_till_today,
        loan.tentative_return_date,
        current_date
    )
    
    return LoanResponse(
        loan_id=loan.loan_id,
        loan_number=loan.loan_number,
        customer_id=loan.customer_id,
        principal_amount=loan.principal_amount,
        current_principal_amount=loan.current_principal_amount,
        annual_interest_rate=loan.annual_interest_rate,
        duration_months=loan.duration_months,
        loan_date=loan.loan_date,
        tentative_return_date=loan.tentative_return_date,
        total_interest_accrued=loan.total_interest_accrued,
        interest_till_today=interest_till_today,
        today_interest=daily_interest,
        total_amount_collected=loan.total_amount_collected,
        last_payment_date=loan.last_payment_date,
        remarks=loan.remarks,
        status=status,
        created_by=loan.created_by,
        created_at=loan.created_at,
        updated_at=loan.updated_at,
        outstanding=outstanding,
        days_running=days_running,
        daily_interest=daily_interest,
        customer_name=customer_name,
        customer_code=customer_code
    )

def create_loan(db: Session, loan_in: LoanCreate, user_id: int) -> LoanResponse:
    customer = db.query(Customer).filter(Customer.customer_id == loan_in.customer_id).first()
    if not customer:
        raise HTTPException(status_code=400, detail="Customer not found")
        
    from app.models.capital import CapitalMaster, CapitalTransaction
    from app.services import capital_service

    # Start atomic transaction
    try:
        # Lock capital_master row for update to prevent concurrent updates
        capital = db.query(CapitalMaster).with_for_update().first()
        if not capital:
            # Auto-create if missing
            capital = capital_service.get_or_create_capital_master(db)
            # Re-lock it after creation
            capital = db.query(CapitalMaster).with_for_update().first()

        principal = Decimal(str(loan_in.principal_amount))
        if capital.available_capital < principal:
            raise HTTPException(
                status_code=400,
                detail=f"Insufficient available capital. Available: {capital.available_capital}, Required: {principal}"
            )

        loan_number = generate_loan_number(db)
        
        db_loan = Loan(
            loan_number=loan_number,
            customer_id=loan_in.customer_id,
            principal_amount=principal,
            current_principal_amount=principal,
            annual_interest_rate=loan_in.annual_interest_rate,
            duration_months=loan_in.duration_months,
            loan_date=loan_in.loan_date,
            tentative_return_date=loan_in.tentative_return_date,
            remarks=loan_in.remarks,
            status="ACTIVE",
            created_by=user_id
        )
        
        db.add(db_loan)
        db.flush() # Flush to get db_loan.loan_id
        
        # Deduct available capital
        balance_before = capital.available_capital
        capital.available_capital -= principal
        balance_after = capital.available_capital

        # Log capital transaction
        ledger_tx = CapitalTransaction(
            transaction_type="LOAN_DISBURSEMENT",
            amount=principal,
            reference_type="LOAN",
            reference_id=db_loan.loan_id,
            balance_before=balance_before,
            balance_after=balance_after,
            created_by=user_id,
            created_at=db_loan.loan_date # Align transaction date with loan date
        )
        db.add(ledger_tx)
        
        db.commit()
        db.refresh(db_loan)
        
        return _enrich_loan(db_loan, customer.customer_name, customer.customer_code)
    except Exception as e:
        db.rollback()
        if isinstance(e, HTTPException):
            raise e
        raise HTTPException(status_code=500, detail=f"Database error during loan creation: {str(e)}")

def get_loans(
    db: Session, 
    skip: int = 0, 
    limit: int = 100,
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None
) -> Tuple[List[LoanResponse], int]:
    query = db.query(Loan, Customer).join(Customer, Loan.customer_id == Customer.customer_id)
    
    if start_date:
        query = query.filter(Loan.loan_date >= start_date)
    if end_date:
        query = query.filter(Loan.loan_date <= end_date)
        
    total = query.count()
    results = query.order_by(Loan.created_at.desc()).offset(skip).limit(limit).all()
    
    enriched_loans = [_enrich_loan(loan, customer.customer_name, customer.customer_code) for loan, customer in results]
    return enriched_loans, total

def get_loan(db: Session, loan_id: int) -> LoanResponse:
    result = db.query(Loan, Customer).join(Customer, Loan.customer_id == Customer.customer_id).filter(Loan.loan_id == loan_id).first()
    if not result:
        raise HTTPException(status_code=404, detail="Loan not found")
    
    loan, customer = result
    return _enrich_loan(loan, customer.customer_name, customer.customer_code)

def update_loan_status(db: Session, loan_id: int, status: str) -> LoanResponse:
    result = db.query(Loan, Customer).join(Customer, Loan.customer_id == Customer.customer_id).filter(Loan.loan_id == loan_id).first()
    if not result:
        raise HTTPException(status_code=404, detail="Loan not found")
        
    loan, customer = result
    loan.status = status
    db.commit()
    db.refresh(loan)
    return _enrich_loan(loan, customer.customer_name, customer.customer_code)

def get_customer_loans(db: Session, customer_id: int) -> List[LoanResponse]:
    customer = db.query(Customer).filter(Customer.customer_id == customer_id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")
        
    loans = db.query(Loan).filter(Loan.customer_id == customer_id).order_by(Loan.created_at.desc()).all()
    
    return [_enrich_loan(loan, customer.customer_name, customer.customer_code) for loan in loans]

def update_loan(db: Session, loan_id: int, loan_in: LoanUpdate) -> LoanResponse:
    result = db.query(Loan, Customer).join(Customer, Loan.customer_id == Customer.customer_id).filter(Loan.loan_id == loan_id).first()
    if not result:
        raise HTTPException(status_code=404, detail="Loan not found")
        
    loan, customer = result
    
    if loan_in.remarks is not None:
        loan.remarks = loan_in.remarks
        
    db.commit()
    db.refresh(loan)
    
    return _enrich_loan(loan, customer.customer_name, customer.customer_code)

def get_dashboard_summary(db: Session) -> DashboardSummaryResponse:
    # We fetch all loans to dynamically calculate their active status, outstanding, etc.
    # In a highly scaled environment, this would be a materialized view or calculated asynchronously.
    # For Phase 1, we calculate on the fly for complete accuracy.
    loans, _ = get_loans(db, skip=0, limit=10000)
    
    active_loans = 0
    outstanding = Decimal('0.00')
    interest_till_today = Decimal('0.00')
    loans_given_today = 0
    
    today = datetime.now(timezone.utc).date()
    
    for loan in loans:
        if loan.status == "ACTIVE" or loan.status == "OVERDUE":
            active_loans += 1
            outstanding += loan.outstanding
            interest_till_today += loan.interest_till_today
            
        if loan.loan_date.date() == today:
            loans_given_today += 1
            
    from app.services import capital_service
    cap = capital_service.get_capital(db)
            
    return DashboardSummaryResponse(
        active_loans=active_loans,
        outstanding=outstanding,
        interest_till_today=interest_till_today,
        loans_given_today=loans_given_today,
        total_capital=cap["total_capital"],
        available_capital=cap["available_capital"],
        deployed_capital=cap["capital_deployed"]
    )
