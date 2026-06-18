from sqlalchemy.orm import Session
from sqlalchemy import func
from decimal import Decimal
from typing import List, Tuple, Optional
from datetime import datetime, timezone
from fastapi import HTTPException
from app.models.capital import CapitalMaster, CapitalTransaction
from app.models.user import User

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

def get_capital(db: Session) -> dict:
    """Gets capital info and adds deployed_capital dynamically."""
    capital = get_or_create_capital_master(db)
    
    from app.models.loan import Loan
    deployed_capital = db.query(func.sum(Loan.current_principal_amount)).\
        filter(Loan.status.in_(["ACTIVE", "OVERDUE"])).scalar() or Decimal('0.00')
        
    return {
        "capital_id": capital.capital_id,
        "total_capital": capital.total_capital,
        "available_capital": capital.available_capital,
        "capital_deployed": deployed_capital,
        "created_by": capital.created_by,
        "created_at": capital.created_at
    }

def add_capital(db: Session, amount: Decimal, user_id: int, date: Optional[datetime] = None, remarks: Optional[str] = None) -> dict:
    """
    Adds capital.
    Increases: total_capital, available_capital
    Creates ledger transaction: transaction_type = CAPITAL_ADD
    """
    if amount <= 0:
        raise HTTPException(status_code=400, detail="Amount must be greater than 0")

    # Lock capital_master row for update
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

    tx_date = date if date is not None else datetime.now(timezone.utc)

    db_tx = CapitalTransaction(
        transaction_type="CAPITAL_ADD",
        amount=amount,
        reference_type="MANUAL",
        reference_id=None,
        balance_before=balance_before,
        balance_after=balance_after,
        created_by=user_id,
        created_at=tx_date
    )
    db.add(db_tx)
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

    # Lock capital_master row for update
    capital = db.query(CapitalMaster).with_for_update().first()
    if not capital:
        raise HTTPException(status_code=400, detail="Capital master record not found")

    if amount > capital.available_capital:
        raise HTTPException(status_code=400, detail=f"Insufficient available capital. Available: {capital.available_capital}")

    balance_before = capital.available_capital
    capital.total_capital -= amount
    capital.available_capital -= amount
    balance_after = capital.available_capital

    tx_date = date if date is not None else datetime.now(timezone.utc)

    db_tx = CapitalTransaction(
        transaction_type="CAPITAL_WITHDRAW",
        amount=amount,
        reference_type="MANUAL",
        reference_id=None,
        balance_before=balance_before,
        balance_after=balance_after,
        created_by=user_id,
        created_at=tx_date
    )
    db.add(db_tx)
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
