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

def _enrich_loan(loan: Loan, first_name: str, last_name: str, customer_code: str) -> LoanResponse:
    """Calculates all dynamic fields and returns a LoanResponse"""
    current_date = datetime.now(timezone.utc)
    
    # Calculate daily interest
    daily_interest = loan_calculation_service.calculate_daily_interest(
        loan.current_principal_amount,
        loan.annual_interest_rate
    )
    
    # Calculate days running since last payment (or loan date)
    anchor_date = loan.last_payment_date if loan.last_payment_date else loan.loan_date
    days_running = loan_calculation_service.calculate_days_running(
        anchor_date,
        current_date
    )
    
    # Calculate dynamically accrued interest since anchor_date
    dynamic_interest = loan_calculation_service.calculate_interest_till_today(
        daily_interest,
        days_running
    )
    
    # Total interest till today is any previously unpaid interest + newly accrued interest (quantized)
    interest_till_today = ((loan.total_interest_accrued or Decimal('0.00')) + dynamic_interest).quantize(Decimal('0.01'))
    
    # Calculate outstanding (quantized)
    outstanding = loan_calculation_service.calculate_outstanding(
        loan.current_principal_amount,
        interest_till_today
    ).quantize(Decimal('0.01'))
    
    daily_interest = daily_interest.quantize(Decimal('0.01'))
    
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
        first_name=first_name,
        last_name=last_name,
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

        import uuid
        temp_code = f"TEMP-{uuid.uuid4().hex[:8]}"
        
        db_loan = Loan(
            loan_number=temp_code,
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
        
        # Now assign the actual sequential code
        db_loan.loan_number = f"LOAN{db_loan.loan_id:05d}"
        db.flush()
        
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
            created_at=datetime.now(timezone.utc)
        )
        db.add(ledger_tx)
        db.flush()
        
        # Refresh Rokad Mel for the business date before committing
        from app.services import rokad_mel_service
        rokad_mel_service.refresh_business_day(
            db=db,
            business_date=db_loan.loan_date,
            user_id=user_id,
            source="LOAN_DISBURSEMENT",
            commit=False
        )
        
        from app.models.user import User
        from app.services.audit_log_service import AuditLogService
        
        user = db.query(User).filter(User.user_id == user_id).first()
        
        AuditLogService.log_loan(
            db=db,
            user=user,
            action="LOAN_CREATED",
            loan_id=db_loan.loan_id,
            loan_number=db_loan.loan_number,
            business_date=str(db_loan.loan_date),
            description=f"Loan {db_loan.loan_number} created for customer {customer.first_name} {customer.last_name}",
            new_values={
                "customer_id": db_loan.customer_id,
                "principal_amount": float(db_loan.principal_amount),
                "annual_interest_rate": float(db_loan.annual_interest_rate),
                "duration_months": db_loan.duration_months
            }
        )
        
        AuditLogService.log_capital(
            db=db,
            user=user,
            action="CAPITAL_REDUCED",
            transaction_id=ledger_tx.transaction_id,
            business_date=str(db_loan.loan_date),
            description=f"Capital reduced by {principal} for loan {db_loan.loan_number}",
            old_values={"available_capital": float(balance_before)},
            new_values={"available_capital": float(balance_after)}
        )
        
        AuditLogService.log_capital_transaction(
            db=db,
            user=user,
            action="TRANSACTION_CREATED",
            transaction_id=ledger_tx.transaction_id,
            business_date=str(db_loan.loan_date),
            description=f"Capital transaction created for loan {db_loan.loan_number}",
            new_values={
                "transaction_type": "LOAN_DISBURSEMENT",
                "amount": float(principal),
                "balance_before": float(balance_before),
                "balance_after": float(balance_after)
            }
        )
        
        db.flush()
        from app.services.capital_service import validate_capital_consistency
        validate_capital_consistency(db)
        
        db.commit()
        db.refresh(db_loan)
        
        return _enrich_loan(db_loan, customer.first_name, customer.last_name, customer.customer_code)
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
    
    enriched_loans = [_enrich_loan(loan, customer.first_name, customer.last_name, customer.customer_code) for loan, customer in results]
    return enriched_loans, total

def get_loan(db: Session, loan_id: int) -> LoanResponse:
    result = db.query(Loan, Customer).join(Customer, Loan.customer_id == Customer.customer_id).filter(Loan.loan_id == loan_id).first()
    if not result:
        raise HTTPException(status_code=404, detail="Loan not found")
    
    loan, customer = result
    return _enrich_loan(loan, customer.first_name, customer.last_name, customer.customer_code)

def update_loan_status(db: Session, loan_id: int, status: str) -> LoanResponse:
    result = db.query(Loan, Customer).join(Customer, Loan.customer_id == Customer.customer_id).filter(Loan.loan_id == loan_id).first()
    if not result:
        raise HTTPException(status_code=404, detail="Loan not found")
        
    loan, customer = result
    old_status = loan.status
    loan.status = status
    
    from app.services.audit_log_service import AuditLogService
    AuditLogService.log_loan(
        db=db,
        user=None,
        action="STATUS_CHANGED",
        loan_id=loan.loan_id,
        loan_number=loan.loan_number,
        business_date=str(loan.loan_date),
        description=f"Loan {loan.loan_number} status changed to {status}",
        old_values={"status": old_status},
        new_values={"status": status}
    )
    
    db.commit()
    db.refresh(loan)
    
    return _enrich_loan(loan, customer.first_name, customer.last_name, customer.customer_code)

def get_customer_loans(db: Session, customer_id: int) -> List[LoanResponse]:
    customer = db.query(Customer).filter(Customer.customer_id == customer_id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")
        
    loans = db.query(Loan).filter(Loan.customer_id == customer_id).order_by(Loan.created_at.desc()).all()
    
    return [_enrich_loan(loan, customer.first_name, customer.last_name, customer.customer_code) for loan in loans]

def update_loan(db: Session, loan_id: int, loan_in: LoanUpdate) -> LoanResponse:
    result = db.query(Loan, Customer).join(Customer, Loan.customer_id == Customer.customer_id).filter(Loan.loan_id == loan_id).first()
    if not result:
        raise HTTPException(status_code=404, detail="Loan not found")
        
    loan, customer = result
    
    old_remarks = loan.remarks
    if loan_in.remarks is not None:
        loan.remarks = loan_in.remarks
        
    from app.services.audit_log_service import AuditLogService
    AuditLogService.log_loan(
        db=db,
        user=None,
        action="LOAN_UPDATED",
        loan_id=loan.loan_id,
        loan_number=loan.loan_number,
        business_date=str(loan.loan_date),
        description=f"Loan {loan.loan_number} remarks updated",
        old_values={"remarks": old_remarks},
        new_values={"remarks": loan_in.remarks}
    )
    
    db.commit()
    db.refresh(loan)
    
    return _enrich_loan(loan, customer.first_name, customer.last_name, customer.customer_code)

