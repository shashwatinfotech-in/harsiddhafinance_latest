from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy.orm import Session
from typing import Optional, List
from datetime import datetime
from app.dependencies import get_db
from app.schemas.payment import PaymentCreate, PaymentResponse, PaymentHistoryResponse, LoanSummaryResponse
from app.services import payment_service
from app.routers.auth import get_current_user
from app.utils.date_validators import validate_transaction_date, validate_date_range

router = APIRouter(
    prefix="/api/payments",
    tags=["Payments"]
)

@router.post("", response_model=PaymentResponse)
def collect_payment(
    payment_data: PaymentCreate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Collect a payment for a loan.
    """
    validate_transaction_date(payment_data.payment_date)
    return payment_service.collect_payment(db, payment_data, current_user.user_id)

@router.get("", response_model=PaymentHistoryResponse)
def get_payments(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=10000),
    customer_id: Optional[int] = None,
    loan_id: Optional[int] = None,
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    payment_mode: Optional[str] = None,
    payment_type: Optional[str] = None,
    user_id: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Get payment history with filters.
    """
    validate_date_range(start_date, end_date, allow_future=True)
    return payment_service.get_payments(
        db=db,
        skip=skip,
        limit=limit,
        customer_id=customer_id,
        loan_id=loan_id,
        start_date=start_date,
        end_date=end_date,
        payment_mode=payment_mode,
        payment_type=payment_type,
        user_id=user_id
    )

@router.get("/{payment_id}", response_model=PaymentResponse)
def get_payment(
    payment_id: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Get a specific payment by ID.
    """
    return payment_service.get_payment(db, payment_id)

@router.get("/loan/{loan_id}/summary", response_model=LoanSummaryResponse)
def get_loan_summary(
    loan_id: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Get loan summary for payment collection.
    """
    return payment_service.get_loan_summary(db, loan_id)
