from sqlalchemy.orm import Session
from sqlalchemy import func
from decimal import Decimal
from typing import List, Tuple, Optional
from datetime import datetime, timezone
from fastapi import HTTPException
from app.models.capital import CapitalMaster, CapitalTransaction
from app.models.user import User
from app.services.audit_log_service import AuditLogService

def get_or_create_capital_master(db: Session) -> CapitalMaster:
    """Ensures capital_master row exists and returns it."""
    capital = db.query(CapitalMaster).first()
    if not capital:
        capital = CapitalMaster(
            total_capital=Decimal('0.00'),
            available_capital=Decimal('0.00'),
            created_by=None
        )
        db.add(capital)
        db.commit()
        db.refresh(capital)
    return capital

def validate_capital_consistency(db: Session, raise_exception: bool = True) -> bool:
    """
    Validates the accounting equation: Total Capital = Available Capital + Deployed Capital.
    Also checks for negative available or total capital.
    Logs an error and optionally raises an exception if a violation is found.
    """
    capital = db.query(CapitalMaster).first()
    if not capital:
        return True
        
    from app.services.kpi_service import get_capital_kpi
    kpi = get_capital_kpi(db)
    deployed_capital = kpi["capital_deployed"]
        
    errors = []
    if capital.available_capital < 0:
        errors.append(f"Available capital is negative: {capital.available_capital}")
    if capital.total_capital < 0:
        errors.append(f"Total capital is negative: {capital.total_capital}")
        
    # Floating point comparison safe margin
    if abs(capital.available_capital + deployed_capital - capital.total_capital) > Decimal('0.01'):
        errors.append(
            f"Accounting mismatch: Available ({capital.available_capital}) + "
            f"Deployed ({deployed_capital}) != Total ({capital.total_capital})"
        )
        
    if errors:
        error_msg = "Capital Consistency Violation: " + " | ".join(errors)
        import logging
        logging.error(error_msg)
        
        # Log to audit logs if possible
        AuditLogService.log_capital(
            db=db,
            user=None,
            action="CONSISTENCY_ERROR",
            transaction_id=None,
            business_date=str(datetime.now(timezone.utc).date()),
            description=error_msg,
            old_values={},
            new_values={}
        )
        
        if raise_exception:
            raise HTTPException(status_code=500, detail="Transaction rolled back due to capital consistency violation.")
        return False
        
    return True

def get_capital(db: Session) -> dict:
    """Gets capital info from the shared KPI service."""
    # Ensure capital_master exists
    get_or_create_capital_master(db)
    
    from app.services.kpi_service import get_capital_kpi
    kpi = get_capital_kpi(db)
    
    capital = db.query(CapitalMaster).first()
    
    return {
        "capital_id": capital.capital_id if capital else None,
        "total_capital": kpi["total_capital"],
        "available_capital": kpi["available_capital"],
        "capital_deployed": kpi["capital_deployed"],
        "collections_received": kpi["collections_received"],
        "created_by": capital.created_by if capital else None,
        "created_at": capital.created_at if capital else None
    }

def add_capital(db: Session, amount: Decimal, user_id: int, date: Optional[datetime] = None, remarks: Optional[str] = None) -> dict:
    """
    Adds capital.
    Increases: total_capital, available_capital
    Creates ledger transaction: transaction_type = CAPITAL_ADD
    """
    if amount <= 0:
        raise HTTPException(status_code=400, detail="Amount must be greater than 0")

    capital = db.query(CapitalMaster).with_for_update().first()
    if not capital:
        capital = CapitalMaster(
            total_capital=Decimal('0.00'),
            available_capital=Decimal('0.00'),
            created_by=user_id
        )
        db.add(capital)
        db.flush()

    balance_before = capital.available_capital
    capital.total_capital += amount
    capital.available_capital += amount
    balance_after = capital.available_capital

    created_at = datetime.now(timezone.utc)
    business_date = date.date() if date else created_at.date()

    db_tx = CapitalTransaction(
        transaction_type="CAPITAL_ADD",
        amount=amount,
        reference_type="MANUAL",
        reference_id=None,
        balance_before=balance_before,
        balance_after=balance_after,
        created_by=user_id,
        created_at=created_at
    )
    db.add(db_tx)
    db.flush()
    
    # Refresh Rokad Mel for the business date before committing
    from app.services import rokad_mel_service
    rokad_mel_service.refresh_business_day(
        db=db,
        business_date=business_date,
        user_id=user_id,
        source="CAPITAL_ADDITION",
        commit=False
    )
    
    user = db.query(User).filter(User.user_id == user_id).first()
    
    AuditLogService.log_capital(
        db=db,
        user=user,
        action="CAPITAL_ADDED",
        transaction_id=db_tx.transaction_id,
        business_date=str(business_date),
        description=f"Capital increased by {amount}",
        old_values={"available_capital": float(balance_before), "total_capital": float(balance_before)},
        new_values={"available_capital": float(balance_after), "total_capital": float(capital.total_capital)}
    )
    
    AuditLogService.log_capital_transaction(
        db=db,
        user=user,
        action="TRANSACTION_CREATED",
        transaction_id=db_tx.transaction_id,
        business_date=str(business_date),
        description=f"Capital transaction created for {amount}",
        new_values={
            "transaction_type": "CAPITAL_ADD",
            "amount": float(amount),
            "balance_before": float(balance_before),
            "balance_after": float(balance_after)
        }
    )
    
    db.flush()
    validate_capital_consistency(db)
    db.commit()
    db.refresh(capital)

    return get_capital(db)

def withdraw_capital(db: Session, amount: Decimal, user_id: int, date: Optional[datetime] = None, remarks: Optional[str] = None) -> dict:
    """
    Withdraws capital.
    Decreases: total_capital, available_capital
    Creates ledger transaction: transaction_type = CAPITAL_WITHDRAW
    """
    if amount <= 0:
        raise HTTPException(status_code=400, detail="Amount must be greater than 0")

    capital = db.query(CapitalMaster).with_for_update().first()
    if not capital:
        raise HTTPException(status_code=400, detail="Capital master record not found")

    if amount > capital.available_capital:
        raise HTTPException(status_code=400, detail=f"Insufficient available capital. Available: {capital.available_capital}")

    balance_before = capital.available_capital
    capital.total_capital -= amount
    capital.available_capital -= amount
    balance_after = capital.available_capital

    created_at = datetime.now(timezone.utc)
    business_date = date.date() if date else created_at.date()

    db_tx = CapitalTransaction(
        transaction_type="CAPITAL_WITHDRAW",
        amount=amount,
        reference_type="MANUAL",
        reference_id=None,
        balance_before=balance_before,
        balance_after=balance_after,
        created_by=user_id,
        created_at=created_at
    )
    db.add(db_tx)
    db.flush()
    
    # Refresh Rokad Mel for the business date before committing
    from app.services import rokad_mel_service
    rokad_mel_service.refresh_business_day(
        db=db,
        business_date=business_date,
        user_id=user_id,
        source="CAPITAL_WITHDRAWAL",
        commit=False
    )
    
    user = db.query(User).filter(User.user_id == user_id).first()
    
    AuditLogService.log_capital(
        db=db,
        user=user,
        action="CAPITAL_WITHDRAWN",
        transaction_id=db_tx.transaction_id,
        business_date=str(business_date),
        description=f"Capital decreased by {amount}",
        old_values={"available_capital": float(balance_before), "total_capital": float(capital.total_capital + amount)},
        new_values={"available_capital": float(balance_after), "total_capital": float(capital.total_capital)}
    )
    
    AuditLogService.log_capital_transaction(
        db=db,
        user=user,
        action="TRANSACTION_CREATED",
        transaction_id=db_tx.transaction_id,
        business_date=str(business_date),
        description=f"Capital transaction created for {amount}",
        new_values={
            "transaction_type": "CAPITAL_WITHDRAW",
            "amount": float(amount),
            "balance_before": float(balance_before),
            "balance_after": float(balance_after)
        }
    )
    
    db.flush()
    validate_capital_consistency(db)
    db.commit()
    db.refresh(capital)

    return get_capital(db)

def get_capital_transactions(db: Session, page: int = 1, per_page: int = 10, start_date: Optional[datetime] = None, end_date: Optional[datetime] = None) -> Tuple[List[dict], int]:
    """Gets paginated and filtered capital transactions with creator names."""
    query = db.query(CapitalTransaction, User.full_name).\
        outerjoin(User, CapitalTransaction.created_by == User.user_id)

    if start_date:
        query = query.filter(CapitalTransaction.created_at >= start_date)
    if end_date:
        query = query.filter(CapitalTransaction.created_at <= end_date)

    total = query.count()
    offset = (page - 1) * per_page
    results = query.order_by(CapitalTransaction.created_at.desc(), CapitalTransaction.transaction_id.desc()).offset(offset).limit(per_page).all()

    transactions_list = []
    for tx, full_name in results:
        transactions_list.append({
            "transaction_id": tx.transaction_id,
            "transaction_type": tx.transaction_type,
            "amount": tx.amount,
            "reference_type": tx.reference_type,
            "reference_id": tx.reference_id,
            "balance_before": tx.balance_before,
            "balance_after": tx.balance_after,
            "created_by": tx.created_by,
            "created_by_name": full_name or "System",
            "created_at": tx.created_at
        })

    return transactions_list, total
