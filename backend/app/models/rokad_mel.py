from sqlalchemy import Column, Integer, Numeric, String, Date, DateTime, ForeignKey, Enum
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
import enum

from app.database import Base

class RokadMelStatus(str, enum.Enum):
    DRAFT = "DRAFT"
    VERIFIED = "VERIFIED"

class RokadMel(Base):
    __tablename__ = "rokad_mel"

    rokad_id = Column(Integer, primary_key=True, index=True)
    business_date = Column(Date, unique=True, index=True, nullable=False)
    
    opening_balance = Column(Numeric(15, 2), default=0.00, nullable=False)
    capital_added = Column(Numeric(15, 2), default=0.00, nullable=False)
    capital_removed = Column(Numeric(15, 2), default=0.00, nullable=False)
    loan_disbursed = Column(Numeric(15, 2), default=0.00, nullable=False)
    loan_collection = Column(Numeric(15, 2), default=0.00, nullable=False)
    closing_balance = Column(Numeric(15, 2), default=0.00, nullable=False)
    
    status = Column(Enum(RokadMelStatus), default=RokadMelStatus.DRAFT, nullable=False)
    
    generated_by = Column(Integer, ForeignKey("users.user_id"), nullable=False)
    generated_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    generation_source = Column(String, nullable=True)
    
    verified_by = Column(Integer, ForeignKey("users.user_id"), nullable=True)
    verified_at = Column(DateTime(timezone=True), nullable=True)

    # Relationships
    generator = relationship("User", foreign_keys=[generated_by])
    verifier = relationship("User", foreign_keys=[verified_by])
