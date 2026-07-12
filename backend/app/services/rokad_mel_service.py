from sqlalchemy.orm import Session
from sqlalchemy import func, desc, asc
from decimal import Decimal
from typing import List, Tuple, Optional
from datetime import datetime, date, timezone
from fastapi import HTTPException
from sqlalchemy.exc import IntegrityError

from app.models.rokad_mel import RokadMel, RokadMelStatus
from app.models.capital import CapitalTransaction
from app.models.loan import Loan
from app.models.payment import Payment
from app.models.user import User
from app.models.customer import Customer

from app.schemas.rokad_mel import RokadMelResponse, DailyTransactionResponse

def _enrich_rokad_mel(db: Session, rokad: RokadMel) -> RokadMelResponse:
    generator = db.query(User).filter(User.user_id == rokad.generated_by).first()
    verifier = db.query(User).filter(User.user_id == rokad.verified_by).first() if rokad.verified_by else None
    
    # Calculate total transactions
    capital_tx_count = db.query(func.count(CapitalTransaction.transaction_id)).filter(func.date(CapitalTransaction.created_at) == rokad.business_date).scalar() or 0
    loan_tx_count = db.query(func.count(Loan.loan_id)).filter(Loan.loan_date == rokad.business_date).scalar() or 0
    payment_tx_count = db.query(func.count(Payment.payment_id)).filter(func.date(Payment.payment_date) == rokad.business_date).scalar() or 0
    
    total_tx = capital_tx_count + loan_tx_count + payment_tx_count
    
    return RokadMelResponse(
        rokad_id=rokad.rokad_id,
        business_date=rokad.business_date,
        opening_balance=rokad.opening_balance,
        capital_added=rokad.capital_added,
        capital_removed=rokad.capital_removed,
        loan_disbursed=rokad.loan_disbursed,
        loan_collection=rokad.loan_collection,
        closing_balance=rokad.closing_balance,
        status=rokad.status,
        generated_by=rokad.generated_by,
        generated_at=rokad.generated_at,
        generated_by_name=generator.full_name if generator else None,
        generation_source=rokad.generation_source,
        verified_by=rokad.verified_by,
        verified_at=rokad.verified_at,
        verified_by_name=verifier.full_name if verifier else None,
        total_transactions=total_tx
    )

def refresh_business_day(db: Session, business_date: date, user_id: int, source: str = "MANUAL_GENERATION", commit: bool = False) -> RokadMelResponse:
    from datetime import date, datetime
    
    if isinstance(business_date, datetime):
        business_date = business_date.date()
    elif isinstance(business_date, str):
        business_date = datetime.strptime(business_date, "%Y-%m-%d").date()

    # Check if a verified record already exists
    existing = db.query(RokadMel).with_for_update().filter(RokadMel.business_date == business_date).first()
    if existing and existing.status == RokadMelStatus.VERIFIED:
        raise HTTPException(status_code=400, detail=f"Business date {business_date} has already been verified. Financial transactions are not permitted.")
        
    # Get previous closing balance
    prev_rokad = db.query(RokadMel).filter(RokadMel.business_date < business_date).order_by(desc(RokadMel.business_date)).first()
    opening_balance = prev_rokad.closing_balance if prev_rokad else Decimal('0.00')
    
    # Capital Transactions for the day
    capital_txs = db.query(CapitalTransaction).filter(func.date(CapitalTransaction.created_at) == business_date).all()
    capital_added = sum((tx.amount for tx in capital_txs if tx.transaction_type == 'CAPITAL_ADD'), Decimal('0.00'))
    capital_removed = sum((tx.amount for tx in capital_txs if tx.transaction_type == 'CAPITAL_WITHDRAW'), Decimal('0.00'))
    
    # Loan Disbursements for the day
    loans = db.query(Loan).filter(Loan.loan_date == business_date).all()
    loan_disbursed = sum((loan.principal_amount for loan in loans), Decimal('0.00'))
    
    # Payments Collected for the day
    payments = db.query(Payment).filter(func.date(Payment.payment_date) == business_date).all()
    loan_collection = sum((payment.amount_paid for payment in payments), Decimal('0.00'))
    
    # Calculate closing balance
    closing_balance = opening_balance + capital_added - capital_removed - loan_disbursed + loan_collection
    
    if existing:
        existing.opening_balance = opening_balance
        existing.capital_added = capital_added
        existing.capital_removed = capital_removed
        existing.loan_disbursed = loan_disbursed
        existing.loan_collection = loan_collection
        existing.closing_balance = closing_balance
        existing.generated_by = user_id
        existing.generated_at = datetime.now(timezone.utc)
        existing.generation_source = source
        from app.services.audit_log_service import AuditLogService
        AuditLogService.log_rokad(
            db=db,
            user=db.query(User).filter(User.user_id == user_id).first(),
            action="ROKAD_REGENERATED",
            rokad_id=existing.rokad_id,
            business_date=str(existing.business_date),
            description=f"Rokad Mel regenerated for {existing.business_date}",
            old_values={
                "capital_added": float(existing.capital_added - capital_added) if capital_added != existing.capital_added else float(existing.capital_added),
                "closing_balance": float(existing.closing_balance)
            },
            new_values={
                "capital_added": float(capital_added),
                "closing_balance": float(closing_balance)
            }
        )
            
        if commit:
            db.commit()
            db.refresh(existing)
            
        return _enrich_rokad_mel(db, existing)
    else:
        new_rokad = RokadMel(
            business_date=business_date,
            opening_balance=opening_balance,
            capital_added=capital_added,
            capital_removed=capital_removed,
            loan_disbursed=loan_disbursed,
            loan_collection=loan_collection,
            closing_balance=closing_balance,
            status=RokadMelStatus.DRAFT,
            generated_by=user_id,
            generation_source=source
        )
        db.add(new_rokad)
        
        try:
            db.begin_nested() # Create a savepoint
            db.flush() # Try to flush the insert
            db.commit() # Release the savepoint
            
            from app.services.audit_log_service import AuditLogService
            AuditLogService.log_rokad(
                db=db,
                user=db.query(User).filter(User.user_id == user_id).first(),
                action="ROKAD_GENERATED",
                rokad_id=new_rokad.rokad_id,
                business_date=str(new_rokad.business_date),
                description=f"Rokad Mel generated for {new_rokad.business_date}",
                new_values={
                    "opening_balance": float(opening_balance),
                    "closing_balance": float(closing_balance)
                }
            )
            
            if commit:
                db.commit() # Commit the outer transaction if requested
                db.refresh(new_rokad)
            
            return _enrich_rokad_mel(db, new_rokad)
        except IntegrityError:
            db.rollback() # Rollback to the savepoint, preserving the outer transaction
            
            # Record was inserted concurrently. Fetch it and update instead.
            existing = db.query(RokadMel).with_for_update().filter(RokadMel.business_date == business_date).first()
            if existing and existing.status == RokadMelStatus.VERIFIED:
                raise HTTPException(status_code=400, detail=f"Business date {business_date} has already been verified. Financial transactions are not permitted.")
                
            existing.opening_balance = opening_balance
            existing.capital_added = capital_added
            existing.capital_removed = capital_removed
            existing.loan_disbursed = loan_disbursed
            existing.loan_collection = loan_collection
            existing.closing_balance = closing_balance
            existing.generated_by = user_id
            existing.generated_at = datetime.now(timezone.utc)
            existing.generation_source = source
            
            if commit:
                db.commit()
                db.refresh(existing)
            else:
                db.flush()
                
            from app.services.audit_log_service import AuditLogService
            AuditLogService.log_rokad(
                db=db,
                user=db.query(User).filter(User.user_id == user_id).first(),
                action="ROKAD_REGENERATED",
                rokad_id=existing.rokad_id,
                business_date=str(existing.business_date),
                description=f"Rokad Mel regenerated for {existing.business_date} (after concurrency recovery)",
                old_values={"closing_balance": float(existing.closing_balance)},
                new_values={"closing_balance": float(closing_balance)}
            )
            
            return _enrich_rokad_mel(db, existing)

def get_rokad_mel(db: Session, business_date: date) -> Optional[RokadMelResponse]:
    rokad = db.query(RokadMel).filter(RokadMel.business_date == business_date).first()
    if not rokad:
        return None
    return _enrich_rokad_mel(db, rokad)
    
def get_rokad_mels(db: Session, skip: int = 0, limit: int = 100) -> Tuple[List[RokadMelResponse], int]:
    query = db.query(RokadMel)
    total = query.count()
    rokads = query.order_by(desc(RokadMel.business_date)).offset(skip).limit(limit).all()
    return [_enrich_rokad_mel(db, r) for r in rokads], total

def verify_rokad_mel(db: Session, business_date: date, user_id: int) -> RokadMelResponse:
    rokad = db.query(RokadMel).with_for_update().filter(RokadMel.business_date == business_date).first()
    if not rokad:
        raise HTTPException(status_code=404, detail="Rokad Mel not found for this date")
        
    if rokad.status == RokadMelStatus.VERIFIED:
        raise HTTPException(status_code=400, detail="Rokad Mel is already verified")
        
    rokad.status = RokadMelStatus.VERIFIED
    rokad.verified_by = user_id
    rokad.verified_at = datetime.now(timezone.utc)
    from app.services.audit_log_service import AuditLogService
    AuditLogService.log_rokad(
        db=db,
        user=db.query(User).filter(User.user_id == user_id).first(),
        action="ROKAD_VERIFIED",
        rokad_id=rokad.rokad_id,
        business_date=str(rokad.business_date),
        description=f"Rokad Mel verified for {rokad.business_date}",
        old_values={"status": "DRAFT"},
        new_values={"status": "VERIFIED"}
    )
    
    db.commit()
    db.refresh(rokad)
    
    return _enrich_rokad_mel(db, rokad)

def get_daily_transactions(db: Session, business_date: date) -> List[DailyTransactionResponse]:
    transactions = []
    
    # 1. Capital Transactions
    capital_txs = db.query(CapitalTransaction, User).join(User, CapitalTransaction.created_by == User.user_id).filter(func.date(CapitalTransaction.created_at) == business_date).all()
    for tx, user in capital_txs:
        transactions.append(DailyTransactionResponse(
            time=tx.created_at,
            transaction_type=tx.transaction_type,
            module="CAPITAL",
            reference_number=None,
            first_name=None,
            last_name=None,
            loan_number=None,
            description=getattr(tx, 'notes', None) if getattr(tx, 'notes', None) else f"Capital {tx.transaction_type.capitalize()}",
            amount=tx.amount,
            performed_by=user.full_name
        ))
        
    # 2. Loan Disbursements
    loans = db.query(Loan, User, Customer).join(User, Loan.created_by == User.user_id).join(Customer, Loan.customer_id == Customer.customer_id).filter(Loan.loan_date == business_date).all()
    for loan, user, customer in loans:
        full_name = f"{customer.first_name} {customer.last_name}".strip()
        transactions.append(DailyTransactionResponse(
            time=loan.created_at, # Assuming created_at is on the same day, otherwise use loan_date midnight
            transaction_type="DISBURSEMENT",
            module="LOAN",
            reference_number=loan.loan_number,
            first_name=customer.first_name,
            last_name=customer.last_name,
            loan_number=loan.loan_number,
            description=f"Loan issued to {full_name}",
            amount=loan.principal_amount,
            performed_by=user.full_name
        ))
        
    # 3. Payments
    payments = db.query(Payment, User, Loan, Customer).join(User, Payment.created_by == User.user_id).join(Loan, Payment.loan_id == Loan.loan_id).join(Customer, Loan.customer_id == Customer.customer_id).filter(func.date(Payment.payment_date) == business_date).all()
    for payment, user, loan, customer in payments:
        full_name = f"{customer.first_name} {customer.last_name}".strip()
        transactions.append(DailyTransactionResponse(
            time=payment.created_at,
            transaction_type="COLLECTION",
            module="PAYMENT",
            reference_number=payment.payment_number,
            first_name=customer.first_name,
            last_name=customer.last_name,
            loan_number=loan.loan_number,
            description=f"Payment collected from {full_name} ({payment.payment_mode})",
            amount=payment.amount_paid,
            performed_by=user.full_name
        ))
        
    # Sort chronologically by time
    transactions.sort(key=lambda x: x.time.replace(tzinfo=None) if hasattr(x.time, 'replace') else x.time)
    
    return transactions
