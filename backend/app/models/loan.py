from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Numeric
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base

class Loan(Base):
    __tablename__ = "loans"

    loan_id = Column(Integer, primary_key=True, index=True)
    loan_number = Column(String, unique=True, index=True, nullable=False)
    customer_id = Column(Integer, ForeignKey("customers.customer_id"), nullable=False)
    
    principal_amount = Column(Numeric(15, 2), nullable=False)
    current_principal_amount = Column(Numeric(15, 2), nullable=False)
    
    annual_interest_rate = Column(Numeric(15, 2), nullable=False)
    duration_months = Column(Integer, nullable=False)
    
    loan_date = Column(DateTime(timezone=True), nullable=False)
    tentative_return_date = Column(DateTime(timezone=True), nullable=False)
    
    total_interest_accrued = Column(Numeric(15, 2), default=0.00)
    interest_till_today = Column(Numeric(15, 2), default=0.00)
    today_interest = Column(Numeric(15, 2), default=0.00)
    
    total_amount_collected = Column(Numeric(15, 2), default=0.00)
    
    last_payment_date = Column(DateTime(timezone=True), nullable=True)
    
    remarks = Column(String, nullable=True)
    
    status = Column(String, nullable=False, default="ACTIVE")
    
    created_by = Column(Integer, ForeignKey("users.user_id"), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    customer = relationship("Customer", backref="loans")
    user = relationship("User", foreign_keys=[created_by])
