from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from app.dependencies import get_db
from app.schemas.loan import LoanCreate, LoanUpdate, LoanResponse, DashboardSummaryResponse
from app.services import loan_service
from app.services.auth_service import get_current_user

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
    summary = loan_service.get_dashboard_summary(db)
    return {
        "success": True,
        "message": "Dashboard summary retrieved successfully",
        "data": summary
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
    
    if start_date:
        try:
            start_date_parsed = datetime.fromisoformat(start_date.replace("Z", "+00:00"))
        except ValueError:
            try:
                start_date_parsed = datetime.strptime(start_date, "%Y-%m-%d")
            except ValueError:
                pass
                
    if end_date:
        try:
            end_date_parsed = datetime.fromisoformat(end_date.replace("Z", "+00:00"))
        except ValueError:
            try:
                end_date_parsed = datetime.strptime(end_date, "%Y-%m-%d")
            except ValueError:
                pass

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
