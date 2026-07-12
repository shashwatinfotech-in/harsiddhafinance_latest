from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from typing import Optional
from datetime import datetime
from app.dependencies import get_db
from app.schemas.capital import CapitalMasterResponse, CapitalTransactionListResponse, CapitalOperationRequest
from app.services import capital_service
from app.services.auth_service import get_current_user
from app.utils.date_validators import validate_transaction_date, validate_date_range

router = APIRouter(
    prefix="/api/capital",
    tags=["Capital"],
    responses={404: {"description": "Not found"}},
)

@router.get("", response_model=dict)
def get_capital(
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Get current capital details.
    """
    capital = capital_service.get_capital(db)
    return {
        "success": True,
        "message": "Capital stats retrieved successfully",
        "data": capital
    }

@router.get("/transactions", response_model=dict)
def get_capital_transactions(
    page: int = Query(1, ge=1),
    per_page: int = Query(10, ge=1, le=100),
    start_date: Optional[str] = Query(None, description="Filter transactions after this date (YYYY-MM-DD or ISO format)"),
    end_date: Optional[str] = Query(None, description="Filter transactions before this date (YYYY-MM-DD or ISO format)"),
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Get capital transactions list, optionally filtered by FY date range.
    """
    from datetime import timezone
    parsed_start = None
    parsed_end = None
    if start_date:
        try:
            parsed_start = datetime.fromisoformat(start_date.replace("Z", "+00:00"))
        except ValueError:
            parsed_start = datetime.strptime(start_date, "%Y-%m-%d").replace(tzinfo=timezone.utc)
            
    if end_date:
        try:
            parsed_end = datetime.fromisoformat(end_date.replace("Z", "+00:00"))
        except ValueError:
            parsed_end = datetime.strptime(end_date, "%Y-%m-%d").replace(hour=23, minute=59, second=59, microsecond=999999, tzinfo=timezone.utc)

    validate_date_range(parsed_start, parsed_end, allow_future=True)

    transactions, total = capital_service.get_capital_transactions(
        db, page=page, per_page=per_page, start_date=parsed_start, end_date=parsed_end
    )
    return {
        "success": True,
        "message": "Capital transactions retrieved successfully",
        "data": {
            "transactions": transactions,
            "total": total,
            "page": page,
            "per_page": per_page
        }
    }

@router.post("/add", response_model=dict)
def add_capital(
    req: CapitalOperationRequest,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Add capital and log transaction.
    """
    if req.date:
        validate_transaction_date(req.date)
    user_id = current_user.user_id
    capital = capital_service.add_capital(
        db, amount=req.amount, user_id=user_id, date=req.date, remarks=req.remarks
    )
    return {
        "success": True,
        "message": "Capital added successfully",
        "data": capital
    }

@router.post("/withdraw", response_model=dict)
def withdraw_capital(
    req: CapitalOperationRequest,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Withdraw capital and log transaction.
    """
    if req.date:
        validate_transaction_date(req.date)
    user_id = current_user.user_id
    capital = capital_service.withdraw_capital(
        db, amount=req.amount, user_id=user_id, date=req.date, remarks=req.remarks
    )
    return {
        "success": True,
        "message": "Capital withdrawn successfully",
        "data": capital
    }
