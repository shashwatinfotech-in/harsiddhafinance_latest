from pydantic import BaseModel, Field, field_validator
from decimal import Decimal
from datetime import datetime
from typing import Optional, List

class CapitalMasterResponse(BaseModel):
    capital_id: int
    total_capital: Decimal
    available_capital: Decimal
    capital_deployed: Decimal
    created_by: Optional[int] = None
    created_at: datetime

    class Config:
        from_attributes = True

class CapitalTransactionResponse(BaseModel):
    transaction_id: int
    transaction_type: str
    amount: Decimal
    reference_type: Optional[str] = None
    reference_id: Optional[int] = None
    balance_before: Optional[Decimal] = None
    balance_after: Optional[Decimal] = None
    created_by: Optional[int] = None
    created_by_name: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True

class CapitalTransactionListResponse(BaseModel):
    transactions: List[CapitalTransactionResponse]
    total: int
    page: int
    per_page: int

class CapitalOperationRequest(BaseModel):
    amount: Decimal
    date: Optional[datetime] = None
    remarks: Optional[str] = Field(None, max_length=500)

    @field_validator('date')
    @classmethod
    def validate_date(cls, v: Optional[datetime]):
        if v and v.date() > datetime.now().date():
            raise ValueError("Capital date cannot be in the future")
        return v
