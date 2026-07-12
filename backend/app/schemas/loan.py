from pydantic import BaseModel, Field, field_validator, computed_field
from typing import Optional, List
from datetime import datetime
from decimal import Decimal

class LoanBase(BaseModel):
    customer_id: int
    principal_amount: Decimal = Field(gt=0, description="Principal amount must be greater than 0")
    annual_interest_rate: Decimal = Field(ge=0, le=100, description="Interest rate must be between 0 and 100")
    duration_months: int = Field(gt=0, description="Duration must be greater than 0")
    loan_date: datetime
    tentative_return_date: datetime
    remarks: Optional[str] = Field(None, max_length=500)

    @field_validator('loan_date')
    @classmethod
    def validate_loan_date(cls, v: datetime):
        if v.date() > datetime.now().date():
            raise ValueError("Loan date cannot be in the future")
        return v

    @field_validator('tentative_return_date')
    @classmethod
    def validate_dates(cls, v: datetime, info):
        if 'loan_date' in info.data and v < info.data['loan_date']:
            raise ValueError("Tentative return date must be strictly on or after loan date")
        return v

class LoanCreate(LoanBase):
    pass

class LoanUpdate(BaseModel):
    remarks: Optional[str] = Field(None, max_length=500)

class LoanResponse(LoanBase):
    loan_id: int
    loan_number: str
    current_principal_amount: Decimal
    total_interest_accrued: Decimal
    interest_till_today: Decimal
    today_interest: Decimal
    total_amount_collected: Decimal
    last_payment_date: Optional[datetime]
    status: str
    created_by: int
    created_at: datetime
    updated_at: Optional[datetime]

    # Added dynamically computed fields
    outstanding: Decimal
    days_running: int
    daily_interest: Decimal
    first_name: str
    last_name: str
    customer_code: str

    @computed_field
    @property
    def full_name(self) -> str:
        first = self.first_name or ''
        last = self.last_name or ''
        return f"{first} {last}".strip()

    class Config:
        from_attributes = True

class DashboardSummaryResponse(BaseModel):
    active_loans: int
    outstanding: Decimal
    interest_till_today: Decimal
    todays_interest: Decimal
    loans_given_today: int
    total_capital: Decimal
    available_capital: Decimal
    deployed_capital: Decimal
