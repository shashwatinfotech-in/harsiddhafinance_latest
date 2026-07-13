from pydantic import BaseModel, ConfigDict, computed_field
from typing import Optional, List
from decimal import Decimal
from datetime import date, datetime
from app.models.rokad_mel import RokadMelStatus

class RokadMelBase(BaseModel):
    business_date: date

class RokadMelGenerateRequest(RokadMelBase):
    pass

class RokadMelResponse(RokadMelBase):
    rokad_id: int
    opening_balance: Decimal
    capital_added: Decimal
    capital_removed: Decimal
    loan_disbursed: Decimal
    loan_collection: Decimal
    closing_balance: Decimal
    status: RokadMelStatus
    
    generated_by: int
    generated_at: datetime
    generated_by_name: Optional[str] = None
    generation_source: Optional[str] = None
    
    verified_by: Optional[int] = None
    verified_at: Optional[datetime] = None
    verified_by_name: Optional[str] = None
    
    total_transactions: Optional[int] = None

    model_config = ConfigDict(from_attributes=True)

class RokadMelListResponse(BaseModel):
    rokad_mels: List[RokadMelResponse]
    total: int
    page: int
    per_page: int

class DailyTransactionResponse(BaseModel):
    time: datetime
    transaction_type: str
    module: str
    reference_number: Optional[str] = None
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    loan_number: Optional[str] = None
    description: str
    amount: Decimal
    performed_by: Optional[str] = None

    @computed_field
    @property
    def full_name(self) -> Optional[str]:
        if not self.first_name and not self.last_name:
            return None
        first = self.first_name or ''
        last = self.last_name or ''
        return f"{first} {last}".strip()
