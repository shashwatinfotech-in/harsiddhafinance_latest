from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Optional

from app.dependencies import get_db
from app.schemas.customer import (
    CustomerCreate, CustomerUpdate, CustomerResponse, 
    CustomerCommentCreate, CustomerCommentResponse
)
from app.schemas.common import ApiResponse
from app.services import customer_service, loan_service
from app.schemas.loan import LoanResponse
from app.services.auth_service import get_current_user

router = APIRouter(
    prefix="/api/customers",
    tags=["Customers"]
)

@router.get("", response_model=ApiResponse[List[CustomerResponse]])
def get_customers(
    skip: int = 0, 
    limit: int = 100, 
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    search_term: Optional[str] = None,
    db: Session = Depends(get_db)
):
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



    customers = customer_service.get_customers(
        db, skip=skip, limit=limit, start_date=start_date_parsed, end_date=end_date_parsed, search_term=search_term
    )
    return ApiResponse(
        success=True,
        message="Customers fetched successfully",
        data=customers
    )

@router.post("", response_model=ApiResponse[CustomerResponse])
def create_customer(customer: CustomerCreate, db: Session = Depends(get_db)):
    try:
        db_customer = customer_service.create_customer(db, customer)
        return ApiResponse(
            success=True,
            message="Customer created successfully",
            data=db_customer
        )
    except Exception as e:
        import traceback
        print(traceback.format_exc())
        raise

@router.get("/{customer_id}", response_model=ApiResponse[CustomerResponse])
def get_customer(customer_id: int, db: Session = Depends(get_db)):
    db_customer = customer_service.get_customer_by_id(db, customer_id=customer_id)
    if db_customer is None:
        raise HTTPException(status_code=404, detail="Customer not found")
    return ApiResponse(
        success=True,
        message="Customer fetched successfully",
        data=db_customer
    )

@router.put("/{customer_id}", response_model=ApiResponse[CustomerResponse])
def update_customer(customer_id: int, customer: CustomerUpdate, db: Session = Depends(get_db)):
    db_customer = customer_service.update_customer(db, customer_id, customer)
    if db_customer is None:
        raise HTTPException(status_code=404, detail="Customer not found")
    return ApiResponse(
        success=True,
        message="Customer updated successfully",
        data=db_customer
    )

@router.patch("/{customer_id}/deactivate", response_model=ApiResponse[CustomerResponse])
def deactivate_customer(customer_id: int, db: Session = Depends(get_db)):
    db_customer = customer_service.set_customer_active_status(db, customer_id, False)
    if db_customer is None:
        raise HTTPException(status_code=404, detail="Customer not found")
    return ApiResponse(
        success=True,
        message="Customer deactivated successfully",
        data=db_customer
    )

@router.patch("/{customer_id}/activate", response_model=ApiResponse[CustomerResponse])
def activate_customer(customer_id: int, db: Session = Depends(get_db)):
    db_customer = customer_service.set_customer_active_status(db, customer_id, True)
    if db_customer is None:
        raise HTTPException(status_code=404, detail="Customer not found")
    return ApiResponse(
        success=True,
        message="Customer activated successfully",
        data=db_customer
    )

@router.post("/{customer_id}/comments", response_model=ApiResponse[CustomerCommentResponse])
def add_comment(
    customer_id: int, 
    comment: CustomerCommentCreate, 
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    db_customer = customer_service.get_customer_by_id(db, customer_id=customer_id)
    if db_customer is None:
        raise HTTPException(status_code=404, detail="Customer not found")
        
    user_id = current_user.get("user_id") if isinstance(current_user, dict) else getattr(current_user, "user_id", None)
    
    db_comment = customer_service.add_customer_comment(db, customer_id, comment, user_id=user_id)
    return ApiResponse(
        success=True,
        message="Comment added successfully",
        data=db_comment
    )

@router.get("/{customer_id}/comments", response_model=ApiResponse[List[CustomerCommentResponse]])
def get_comments(customer_id: int, db: Session = Depends(get_db)):
    db_customer = customer_service.get_customer_by_id(db, customer_id=customer_id)
    if db_customer is None:
        raise HTTPException(status_code=404, detail="Customer not found")
        
    comments = customer_service.get_customer_comments(db, customer_id)
    return ApiResponse(
        success=True,
        message="Comments fetched successfully",
        data=comments
    )

@router.get("/{customer_id}/loans", response_model=ApiResponse[List[LoanResponse]])
def get_customer_loans(customer_id: int, db: Session = Depends(get_db)):
    db_customer = customer_service.get_customer_by_id(db, customer_id=customer_id)
    if db_customer is None:
        raise HTTPException(status_code=404, detail="Customer not found")
        
    loans = loan_service.get_customer_loans(db, customer_id)
    return ApiResponse(
        success=True,
        message="Customer loans fetched successfully",
        data=loans
    )

