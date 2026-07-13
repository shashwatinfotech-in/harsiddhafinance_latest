from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from app.dependencies import get_db
from app.schemas.loan import LoanCreate, LoanUpdate, LoanResponse, DashboardSummaryResponse
from app.services import loan_service
from app.services.auth_service import get_current_user
from app.utils.date_validators import validate_transaction_date, validate_date_range

router = APIRouter(
    prefix="/api/loans",
    tags=["Loans"],
    responses={404: {"description": "Not found"}},
)

@router.post("", response_model=dict)
def create_loan(
    loan: LoanCreate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Create a new loan. Status is automatically set to ACTIVE by the backend.
    """
    validate_transaction_date(loan.loan_date)
    user_id = current_user.user_id
    created_loan = loan_service.create_loan(db, loan, user_id=user_id)
    return {
        "success": True,
        "message": "Loan created successfully",
        "data": created_loan
    }

@router.get("/dashboard-summary", response_model=dict)
def get_dashboard_summary(
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Get aggregated loan summary for the dashboard.
    """
    from app.services.kpi_service import get_global_kpi
    kpi = get_global_kpi(db)
    
    # Map back to DashboardSummaryResponse shape for backward compatibility
    return {
        "success": True,
        "message": "Dashboard summary retrieved successfully",
        "data": {
            "active_loans": kpi["active_loans"],
            "outstanding": kpi["total_outstanding"],
            "interest_till_today": kpi["interest_till_today"],
            "todays_interest": kpi["todays_interest"],
            "loans_given_today": kpi["loans_given_today"],
            "total_capital": kpi["total_capital"],
            "available_capital": kpi["available_capital"],
            "deployed_capital": kpi["capital_deployed"]
        }
    }

@router.get("", response_model=dict)
def get_loans(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=1000),
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Get a list of all loans with dynamic fields calculated.
    """
    from datetime import datetime
    from typing import Optional
    
    start_date_parsed = None
    end_date_parsed = None
    
    from datetime import timezone
    if start_date:
        try:
            start_date_parsed = datetime.fromisoformat(start_date.replace("Z", "+00:00"))
        except ValueError:
            try:
                start_date_parsed = datetime.strptime(start_date, "%Y-%m-%d").replace(tzinfo=timezone.utc)
            except ValueError:
                pass
                
    if end_date:
        try:
            end_date_parsed = datetime.fromisoformat(end_date.replace("Z", "+00:00"))
        except ValueError:
            try:
                end_date_parsed = datetime.strptime(end_date, "%Y-%m-%d").replace(hour=23, minute=59, second=59, microsecond=999999, tzinfo=timezone.utc)
            except ValueError:
                pass

    validate_date_range(start_date_parsed, end_date_parsed, allow_future=True)

    loans, total = loan_service.get_loans(
        db, skip=skip, limit=limit, start_date=start_date_parsed, end_date=end_date_parsed
    )
    return {
        "success": True,
        "message": "Loans retrieved successfully",
        "data": {
            "total": total,
            "loans": loans
        }
    }

@router.get("/{loan_id}", response_model=dict)
def get_loan(
    loan_id: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Get details of a specific loan with dynamic fields calculated.
    """
    loan = loan_service.get_loan(db, loan_id=loan_id)
    return {
        "success": True,
        "message": "Loan retrieved successfully",
        "data": loan
    }

@router.put("/{loan_id}", response_model=dict)
def update_loan(
    loan_id: int,
    loan: LoanUpdate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Update a loan's remarks. Principal amount cannot be reduced through this endpoint.
    """
    updated_loan = loan_service.update_loan(db, loan_id=loan_id, loan_in=loan)
    return {
        "success": True,
        "message": "Loan updated successfully",
        "data": updated_loan
    }

@router.patch("/{loan_id}/close", response_model=dict)
def close_loan(
    loan_id: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Close a loan manually.
    """
    closed_loan = loan_service.update_loan_status(db, loan_id=loan_id, status="CLOSED")
    return {
        "success": True,
        "message": "Loan closed successfully",
        "data": closed_loan
    }
