from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Numeric
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base

class Payment(Base):
    __tablename__ = "payments"

    payment_id = Column(Integer, primary_key=True, index=True)
    payment_number = Column(String, unique=True, index=True, nullable=False)
    loan_id = Column(Integer, ForeignKey("loans.loan_id"), nullable=False)
    
    payment_date = Column(DateTime(timezone=True), nullable=False)
    
    amount_paid = Column(Numeric(15, 2), nullable=False)
    principal_component = Column(Numeric(15, 2), nullable=False, default=0.00)
    interest_component = Column(Numeric(15, 2), nullable=False, default=0.00)
    
    payment_type = Column(String, nullable=False) # PARTIAL or FULL
    
    # Financial Snapshots
    principal_before = Column(Numeric(15, 2), nullable=False)
    principal_after = Column(Numeric(15, 2), nullable=False)
    outstanding_before = Column(Numeric(15, 2), nullable=False)
    outstanding_after = Column(Numeric(15, 2), nullable=False)
    available_capital_before = Column(Numeric(15, 2), nullable=False)
    available_capital_after = Column(Numeric(15, 2), nullable=False)
    interest_calculated = Column(Numeric(15, 2), nullable=False)
    
    payment_mode = Column(String, nullable=False) # CASH, UPI, BANK_TRANSFER, CHEQUE
    reference_number = Column(String, nullable=True)
    remarks = Column(String, nullable=True)
    
    created_by = Column(Integer, ForeignKey("users.user_id"), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    loan = relationship("Loan", backref="payments")
    user = relationship("User", foreign_keys=[created_by])
