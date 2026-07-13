from pydantic import BaseModel, field_validator, Field
from typing import Optional
from decimal import Decimal, InvalidOperation

class SettingsSchema(BaseModel):
    COMPANY_NAME: Optional[str] = Field(None, max_length=100)
    DEFAULT_INTEREST_RATE: Optional[str] = None
    DEFAULT_FY: Optional[str] = None
    LANGUAGE: Optional[str] = None
    FY_PREFIX: Optional[str] = Field(None, max_length=10)
    DEFAULT_LOAN_STATUS: Optional[str] = None

    @field_validator('DEFAULT_INTEREST_RATE')
    @classmethod
    def validate_interest_rate(cls, v):
        if v is not None:
            try:
                rate = Decimal(v.strip())
                if rate < 0:
                    raise ValueError("Interest rate cannot be negative")
            except (InvalidOperation, ValueError):
                raise ValueError("DEFAULT_INTEREST_RATE must be a valid decimal number")
        return v
