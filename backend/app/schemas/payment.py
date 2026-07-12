from pydantic import BaseModel, Field, computed_field, field_validator
from typing import Optional, List, Literal
from datetime import datetime
from decimal import Decimal

class PaymentBase(BaseModel):
    loan_id: int
    payment_date: datetime
    amount_paid: Decimal
    payment_mode: Literal["CASH", "UPI", "BANK_TRANSFER", "CHEQUE"]
    reference_number: Optional[str] = Field(None, max_length=100)
    remarks: Optional[str] = Field(None, max_length=500)

    @field_validator('payment_date')
    @classmethod
    def validate_payment_date(cls, v: datetime):
        if v.date() > datetime.now().date():
            raise ValueError("Payment date cannot be in the future")
        return v

class PaymentCreate(PaymentBase):
    pass

class PaymentResponse(PaymentBase):
    payment_id: int
    payment_number: str
    
    principal_component: Decimal
    interest_component: Decimal
    payment_type: Literal["PARTIAL", "FULL"]
    
    principal_before: Decimal
    principal_after: Decimal
    outstanding_before: Decimal
    outstanding_after: Decimal
    available_capital_before: Decimal
    available_capital_after: Decimal
    interest_calculated: Decimal
    
    created_by: int
    created_at: datetime
    
    # Enrichment fields for display
    loan_number: Optional[str] = None
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    received_by_name: Optional[str] = None

    @computed_field
    @property
    def full_name(self) -> str:
        first = self.first_name or ''
        last = self.last_name or ''
        return f"{first} {last}".strip()

    class Config:
        from_attributes = True

class PaymentHistoryResponse(BaseModel):
    payments: List[PaymentResponse]
    total: int
    page: int
    per_page: int

class LoanSummaryResponse(BaseModel):
    loan_number: str
    first_name: str
    last_name: str
    customer_code: str
    loan_date: datetime
    tentative_return_date: datetime
    original_principal: Decimal
    current_principal: Decimal
    annual_interest_rate: Decimal
    monthly_interest_rate: Decimal
    interest_till_today: Decimal
    interest_calculated: Decimal
    principal_paid: Decimal
    interest_paid: Decimal
    outstanding_amount: Decimal
    total_paid: Decimal
    last_payment_date: Optional[datetime] = None
    days_since_last_payment: int
    loan_status: str

    @computed_field
    @property
    def full_name(self) -> str:
        first = self.first_name or ''
        last = self.last_name or ''
        return f"{first} {last}".strip()
