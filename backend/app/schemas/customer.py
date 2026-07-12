from pydantic import BaseModel, Field, computed_field
from typing import Optional, List
from datetime import datetime
from decimal import Decimal

class CustomerCommentBase(BaseModel):
    comment_text: str = Field(..., max_length=1000)

class CustomerCommentCreate(CustomerCommentBase):
    pass

class CustomerCommentResponse(CustomerCommentBase):
    comment_id: int
    customer_id: int
    user_id: Optional[int] = None
    created_at: datetime

    @computed_field
    @property
    def user_name(self) -> Optional[str]:
        if hasattr(self, 'user') and getattr(self, 'user', None):
            first = getattr(self.user, 'first_name', '')
            last = getattr(self.user, 'last_name', '')
            return f"{first} {last}".strip() or getattr(self.user, 'username', None)
        return None

    class Config:
        from_attributes = True

class CustomerBase(BaseModel):
    first_name: str = Field(..., max_length=50, pattern=r"^[A-Za-z\s'\-]+$")
    last_name: str = Field(..., max_length=50, pattern=r"^[A-Za-z\s'\-]+$")
    address: Optional[str] = Field(None, max_length=500)
    created_by: Optional[int] = None

class CustomerCreate(CustomerBase):
    pass

class CustomerUpdate(BaseModel):
    first_name: Optional[str] = Field(None, max_length=50, pattern=r"^[A-Za-z\s'\-]+$")
    last_name: Optional[str] = Field(None, max_length=50, pattern=r"^[A-Za-z\s'\-]+$")
    address: Optional[str] = Field(None, max_length=500)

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
    
    # Legacy alias fields for frontend compatibility
    total_loans: int = 0
    active_loans: int = 0

    @computed_field
    @property
    def full_name(self) -> str:
        first = self.first_name or ''
        last = self.last_name or ''
        return f"{first} {last}".strip()

    class Config:
        from_attributes = True
