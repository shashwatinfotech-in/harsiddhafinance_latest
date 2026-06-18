from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Numeric
from sqlalchemy.sql import func
from app.database import Base

class CapitalMaster(Base):
    __tablename__ = "capital_master"

    capital_id = Column(Integer, primary_key=True, index=True)
    total_capital = Column(Numeric(15, 2), default=0.00)
    available_capital = Column(Numeric(15, 2), default=0.00)
    created_by = Column(Integer, ForeignKey("users.user_id"), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

class CapitalTransaction(Base):
    __tablename__ = "capital_transactions"

    transaction_id = Column(Integer, primary_key=True, index=True)
    transaction_type = Column(String, nullable=False)
    amount = Column(Numeric(15, 2), nullable=False)
    reference_type = Column(String, nullable=True)
    reference_id = Column(Integer, nullable=True)
    balance_before = Column(Numeric(15, 2))
    balance_after = Column(Numeric(15, 2))
    created_by = Column(Integer, ForeignKey("users.user_id"), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
