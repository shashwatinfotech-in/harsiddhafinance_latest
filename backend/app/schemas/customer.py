from pydantic import BaseModel, EmailStr, Field
from typing import Optional, List
from datetime import datetime
from decimal import Decimal

class CustomerCommentBase(BaseModel):
    comment_text: str

class CustomerCommentCreate(CustomerCommentBase):
    pass

class CustomerCommentResponse(CustomerCommentBase):
    comment_id: int
    customer_id: int
    user_id: Optional[int] = None
    created_at: datetime

    class Config:
        from_attributes = True

class CustomerBase(BaseModel):
    customer_name: str
    mobile: str = Field(..., pattern=r'^\d{10}$')
    aadhaar_number: str = Field(..., pattern=r'^\d{12}$')
    address: str
    email: Optional[EmailStr] = None
    pan_number: Optional[str] = None
    created_by: Optional[int] = None

class CustomerCreate(CustomerBase):
    pass

class CustomerUpdate(BaseModel):
    customer_name: Optional[str] = None
    mobile: Optional[str] = Field(None, pattern=r'^\d{10}$')
    aadhaar_number: Optional[str] = Field(None, pattern=r'^\d{12}$')
    address: Optional[str] = None
    email: Optional[EmailStr] = None
    pan_number: Optional[str] = None

class CustomerResponse(CustomerBase):
    customer_id: int
    customer_code: str
    created_at: datetime
    updated_at: Optional[datetime] = None
    
    # Aggregation fields computed from loans
    loan_count: int = 0
    active_loan_count: int = 0
    total_outstanding: Decimal = Field(default_factory=lambda: Decimal("0.0"))
    interest_till_today: Decimal = Field(default_factory=lambda: Decimal("0.0"))

    class Config:
        from_attributes = True
