from sqlalchemy import Column, Integer, String, DateTime, JSON, Text
from sqlalchemy.sql import func
from app.database import Base

class AuditLog(Base):
    __tablename__ = "audit_logs"

    audit_id = Column(Integer, primary_key=True, index=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), index=True)
    request_id = Column(String(100), index=True)
    sequence_number = Column(Integer, default=1, index=True)
    execution_time_ms = Column(Integer, nullable=True)
    
    user_id = Column(Integer, index=True, nullable=True)
    username = Column(String(255), nullable=True)
    role = Column(String(50), nullable=True)
    
    module = Column(String(50), index=True)
    entity_type = Column(String(50), index=True)
    entity_id = Column(String(100), index=True, nullable=True)
    
    business_date = Column(String(20), nullable=True, index=True)
    business_identifier = Column(String(100), nullable=True, index=True)
    
    action = Column(String(50), index=True)
    event_type = Column(String(50))
    description = Column(Text, nullable=True)
    
    old_values = Column(JSON, nullable=True)
    new_values = Column(JSON, nullable=True)
    changed_fields = Column(JSON, nullable=True)
    
    ip_address = Column(String(45), nullable=True)
    user_agent = Column(Text, nullable=True)
    request_method = Column(String(10), nullable=True)
    endpoint = Column(String(255), nullable=True)
    http_status = Column(Integer, nullable=True)
    
    remarks = Column(Text, nullable=True)
    session_id = Column(String(100), nullable=True)
