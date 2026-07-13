from sqlalchemy.orm import Session
from sqlalchemy import func
from decimal import Decimal
from typing import List, Tuple, Optional
from datetime import datetime, timezone
from fastapi import HTTPException

from app.models.payment import Payment
from app.models.loan import Loan
from app.models.capital import CapitalMaster, CapitalTransaction
from app.models.customer import Customer
from app.models.user import User

from app.schemas.payment import PaymentCreate, PaymentResponse, PaymentHistoryResponse, LoanSummaryResponse
from app.services import loan_calculation_service

def generate_payment_number(db: Session) -> str:
    """Generates a sequential payment number like HF-PAY-2026-000001"""
    count = db.query(func.count(Payment.payment_id)).scalar()
    current_year = datetime.now(timezone.utc).year
    return f"HF-PAY-{current_year}-{(count + 1):06d}"

def collect_payment(db: Session, payment_data: PaymentCreate, user_id: int) -> PaymentResponse:
    # 1. Fetch and Lock the Loan
    loan = db.query(Loan).with_for_update().filter(Loan.loan_id == payment_data.loan_id).first()
    if not loan:
        raise HTTPException(status_code=404, detail="Loan not found")
        
    if loan.status == "CLOSED":
        raise HTTPException(status_code=400, detail="Cannot collect payment for a CLOSED loan")

    # Payment Date Validations
    payment_date = payment_data.payment_date
    if isinstance(payment_date, datetime):
        payment_date = payment_date.date()

    loan_date = loan.loan_date
    if isinstance(loan_date, datetime):
        loan_date = loan_date.date()

    last_payment_date = loan.last_payment_date
    if last_payment_date and isinstance(last_payment_date, datetime):
        last_payment_date = last_payment_date.date()

    current_date = datetime.now(timezone.utc).date()
    if payment_date > current_date:
        raise HTTPException(status_code=400, detail="Payment date cannot be in the future")
        
    if payment_date < loan_date:
        raise HTTPException(status_code=400, detail="Payment date cannot be before loan disbursement date")
        
    if last_payment_date and payment_date < last_payment_date:
        raise HTTPException(status_code=400, detail="Payment date cannot be before the last payment date")

    # 2. Calculate dynamically accrued interest
    anchor_date = loan.last_payment_date if loan.last_payment_date else loan.loan_date
    daily_interest = loan_calculation_service.calculate_daily_interest(
        loan.current_principal_amount,
        loan.annual_interest_rate
    )
    days_running = loan_calculation_service.calculate_days_running(anchor_date, payment_date)
    dynamic_interest = loan_calculation_service.calculate_interest_till_today(daily_interest, days_running)
    
    # Total Unpaid Interest up to this payment (quantized to 2 decimal places to match accounting standards)
    total_unpaid_interest = ((loan.total_interest_accrued or Decimal('0.00')) + dynamic_interest).quantize(Decimal('0.01'))
    
    # Snapshots before payment
    principal_before = loan.current_principal_amount
    outstanding_before = principal_before + total_unpaid_interest
    
    amount_paid = Decimal(str(payment_data.amount_paid))
    
    if amount_paid > outstanding_before:
        raise HTTPException(status_code=400, detail=f"Amount paid ({amount_paid}) cannot exceed outstanding amount ({outstanding_before})")
        
    # 3. Principal-First Allocation
    principal_component = Decimal('0.00')
    interest_component = Decimal('0.00')
    
    remaining_payment = amount_paid
    
    if remaining_payment > 0 and loan.current_principal_amount > 0:
        if remaining_payment >= loan.current_principal_amount:
            principal_component = loan.current_principal_amount
            loan.current_principal_amount = Decimal('0.00')
            remaining_payment -= principal_component
        else:
            principal_component = remaining_payment
            loan.current_principal_amount -= principal_component
            remaining_payment = Decimal('0.00')
            
    if remaining_payment > 0 and total_unpaid_interest > 0:
        if remaining_payment >= total_unpaid_interest:
            interest_component = total_unpaid_interest
            total_unpaid_interest = Decimal('0.00')
            remaining_payment -= interest_component
        else:
            interest_component = remaining_payment
            total_unpaid_interest -= interest_component
            remaining_payment = Decimal('0.00')
            
    # Update total accrued interest to reflect what wasn't paid yet
    loan.total_interest_accrued = total_unpaid_interest
    
    # Snapshots after payment
    principal_after = loan.current_principal_amount
    outstanding_after = principal_after + total_unpaid_interest
    
    # Update Loan status
    if principal_after <= 0 and total_unpaid_interest <= 0:
        loan.status = "CLOSED"
        
    loan.last_payment_date = payment_date
    loan.total_amount_collected = (loan.total_amount_collected or Decimal('0.00')) + amount_paid

    # 4. Capital Master Update
    capital_master = db.query(CapitalMaster).with_for_update().first()
    if not capital_master:
        capital_master = CapitalMaster(total_capital=0, available_capital=0, created_by=user_id)
        db.add(capital_master)
        db.flush()
        
    available_capital_before = capital_master.available_capital
    total_capital_before = capital_master.total_capital
    capital_master.available_capital += amount_paid
    capital_master.total_capital += interest_component
    available_capital_after = capital_master.available_capital
    total_capital_after = capital_master.total_capital
    
    # 5. Create Capital Transaction
    capital_tx = CapitalTransaction(
        transaction_type="LOAN_REPAYMENT",
        amount=amount_paid,
        reference_type="LOAN",
        reference_id=loan.loan_id,
        balance_before=available_capital_before,
        balance_after=available_capital_after,
        created_by=user_id
    )
    db.add(capital_tx)
    db.flush()
    
    # 6. Create Payment Record
    payment_type = "FULL" if outstanding_after <= 0 else "PARTIAL"
    payment_number = generate_payment_number(db)
    
    payment = Payment(
        payment_number=payment_number,
        loan_id=loan.loan_id,
        payment_date=payment_date,
        amount_paid=amount_paid,
        principal_component=principal_component,
        interest_component=interest_component,
        payment_type=payment_type,
        principal_before=principal_before,
        principal_after=principal_after,
        outstanding_before=outstanding_before,
        outstanding_after=outstanding_after,
        available_capital_before=available_capital_before,
        available_capital_after=available_capital_after,
        interest_calculated=dynamic_interest, # Only the newly accrued portion since last payment
        payment_mode=payment_data.payment_mode,
        reference_number=payment_data.reference_number,
        remarks=payment_data.remarks,
        created_by=user_id
    )
    db.add(payment)
    db.flush()
    
    # Refresh Rokad Mel for the business date before committing
    from app.services import rokad_mel_service
    rokad_mel_service.refresh_business_day(
        db=db,
        business_date=payment_date,
        user_id=user_id,
        source="PAYMENT_COLLECTION",
        commit=False
    )
    
    from app.services.audit_log_service import AuditLogService
    user = db.query(User).filter(User.user_id == user_id).first()
    
    AuditLogService.log_payment(
        db=db,
        user=user,
        action="PAYMENT_COLLECTED",
        payment_id=payment.payment_id,
        payment_number=payment.payment_number,
        loan_number=loan.loan_number,
        business_date=str(payment.payment_date),
        description=f"Payment {payment.payment_number} of {amount_paid} collected for loan {loan.loan_number}",
        old_values={
            "outstanding": float(outstanding_before),
            "principal": float(principal_before),
            "capital": float(available_capital_before)
        },
        new_values={
            "outstanding": float(outstanding_after),
            "principal": float(principal_after),
            "capital": float(available_capital_after)
        }
    )
    
    AuditLogService.log_loan(
        db=db,
        user=user,
        action="LOAN_UPDATED",
        loan_id=loan.loan_id,
        loan_number=loan.loan_number,
        business_date=str(payment.payment_date),
        description=f"Loan {loan.loan_number} updated with payment {payment.payment_number}",
        old_values={
            "principal_amount": float(principal_before),
            "outstanding_amount": float(outstanding_before)
        },
        new_values={
            "principal_amount": float(principal_after),
            "outstanding_amount": float(outstanding_after)
        }
    )
    
    AuditLogService.log_capital(
        db=db,
        user=user,
        action="CAPITAL_INCREASED",
        transaction_id=capital_tx.transaction_id,
        business_date=str(payment.payment_date),
        description=f"Capital increased by {amount_paid} from loan payment {payment.payment_number}",
        old_values={"available_capital": float(available_capital_before), "total_capital": float(total_capital_before)},
        new_values={"available_capital": float(available_capital_after), "total_capital": float(total_capital_after)}
    )
    
    AuditLogService.log_capital_transaction(
        db=db,
        user=user,
        action="TRANSACTION_CREATED",
        transaction_id=capital_tx.transaction_id,
        business_date=str(payment.payment_date),
        description=f"Capital transaction created for payment {payment.payment_number}",
        new_values={
            "transaction_type": "LOAN_REPAYMENT",
            "amount": float(amount_paid),
            "balance_before": float(available_capital_before),
            "balance_after": float(available_capital_after)
        }
    )
    
    db.flush()
    from app.services.capital_service import validate_capital_consistency
    validate_capital_consistency(db)
    
    db.commit()
    db.refresh(payment)
    
    return _enrich_payment(db, payment)

def get_payments(
    db: Session,
    skip: int = 0,
    limit: int = 100,
    customer_id: Optional[int] = None,
    loan_id: Optional[int] = None,
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    payment_mode: Optional[str] = None,
    payment_type: Optional[str] = None,
    user_id: Optional[int] = None
) -> PaymentHistoryResponse:
    
    query = db.query(Payment).join(Loan).join(Customer)
    
    if customer_id:
        query = query.filter(Loan.customer_id == customer_id)
    if loan_id:
        query = query.filter(Payment.loan_id == loan_id)
    if start_date:
        query = query.filter(Payment.payment_date >= start_date)
    if end_date:
        query = query.filter(Payment.payment_date <= end_date)
    if payment_mode:
        query = query.filter(Payment.payment_mode == payment_mode)
    if payment_type:
        query = query.filter(Payment.payment_type == payment_type)
    if user_id:
        query = query.filter(Payment.created_by == user_id)
        
    total = query.count()
    payments = query.order_by(Payment.payment_date.desc()).offset(skip).limit(limit).all()
    
    enriched_payments = [_enrich_payment(db, p) for p in payments]
    
    return PaymentHistoryResponse(
        payments=enriched_payments,
        total=total,
        page=(skip // limit) + 1 if limit > 0 else 1,
        per_page=limit
    )
    
def get_payment(db: Session, payment_id: int) -> PaymentResponse:
    payment = db.query(Payment).filter(Payment.payment_id == payment_id).first()
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")
    return _enrich_payment(db, payment)
    
def get_loan_summary(db: Session, loan_id: int) -> LoanSummaryResponse:
    loan = db.query(Loan).join(Customer).filter(Loan.loan_id == loan_id).first()
    if not loan:
        raise HTTPException(status_code=404, detail="Loan not found")
        
    current_date = datetime.now(timezone.utc)
    anchor_date = loan.last_payment_date if loan.last_payment_date else loan.loan_date
    daily_interest = loan_calculation_service.calculate_daily_interest(loan.current_principal_amount, loan.annual_interest_rate)
    days_running = loan_calculation_service.calculate_days_running(anchor_date, current_date)
    dynamic_interest = loan_calculation_service.calculate_interest_till_today(daily_interest, days_running)
    
    total_unpaid_interest = (loan.total_interest_accrued or Decimal('0.00')) + dynamic_interest
    outstanding = loan.current_principal_amount + total_unpaid_interest
    
    return LoanSummaryResponse(
        loan_number=loan.loan_number,
        first_name=loan.customer.first_name,
        last_name=loan.customer.last_name,
        customer_code=loan.customer.customer_code,
        loan_date=loan.loan_date,
        tentative_return_date=loan.tentative_return_date,
        original_principal=loan.principal_amount,
        current_principal=loan.current_principal_amount,
        annual_interest_rate=loan.annual_interest_rate,
        monthly_interest_rate=loan.annual_interest_rate / Decimal('12.0'),
        interest_till_today=total_unpaid_interest,
        interest_calculated=total_unpaid_interest,
        principal_paid=loan.principal_amount - loan.current_principal_amount,
        interest_paid=(loan.total_amount_collected or Decimal('0.00')) - (loan.principal_amount - loan.current_principal_amount),
        outstanding_amount=outstanding,
        total_paid=loan.total_amount_collected or Decimal('0.00'),
        last_payment_date=loan.last_payment_date,
        days_since_last_payment=days_running,
        loan_status=loan.status
    )
    
def _enrich_payment(db: Session, payment: Payment) -> PaymentResponse:
    loan = db.query(Loan).filter(Loan.loan_id == payment.loan_id).first()
    customer = db.query(Customer).filter(Customer.customer_id == loan.customer_id).first() if loan else None
    user = db.query(User).filter(User.user_id == payment.created_by).first()
    
    return PaymentResponse(
        payment_id=payment.payment_id,
        payment_number=payment.payment_number,
        loan_id=payment.loan_id,
        payment_date=payment.payment_date,
        amount_paid=payment.amount_paid,
        principal_component=payment.principal_component,
        interest_component=payment.interest_component,
        payment_type=payment.payment_type,
        principal_before=payment.principal_before,
        principal_after=payment.principal_after,
        outstanding_before=payment.outstanding_before,
        outstanding_after=payment.outstanding_after,
        available_capital_before=payment.available_capital_before,
        available_capital_after=payment.available_capital_after,
        interest_calculated=payment.interest_calculated,
        payment_mode=payment.payment_mode,
        reference_number=payment.reference_number,
        remarks=payment.remarks,
        created_by=payment.created_by,
        created_at=payment.created_at,
        loan_number=loan.loan_number if loan else None,
        first_name=customer.first_name if customer else None,
        last_name=customer.last_name if customer else None,
        received_by_name=user.full_name if user else None
    )
