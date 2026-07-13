from pydantic import BaseModel, field_validator
from typing import Optional, Dict, Any, List
from datetime import datetime, date

class AuditLogResponse(BaseModel):
    audit_id: int
    created_at: datetime
    request_id: Optional[str] = None
    execution_time_ms: Optional[int] = None
    
    user_id: Optional[int] = None
    username: Optional[str] = None
    role: Optional[str] = None
    
    module: str
    entity_type: str
    entity_id: Optional[str] = None
    
    business_date: Optional[str] = None
    business_identifier: Optional[str] = None
    
    action: str
    event_type: str
    description: Optional[str] = None
    
    old_values: Optional[Dict[str, Any]] = None
    new_values: Optional[Dict[str, Any]] = None
    changed_fields: Optional[List[str]] = None
    
    ip_address: Optional[str] = None
    user_agent: Optional[str] = None
    request_method: Optional[str] = None
    endpoint: Optional[str] = None
    http_status: Optional[int] = None
    
    remarks: Optional[str] = None
    session_id: Optional[str] = None

    @field_validator('business_date', mode='before')
    @classmethod
    def coerce_business_date(cls, v):
        """Convert datetime/date objects to ISO string for serialization."""
        if v is None:
            return None
        if isinstance(v, datetime):
            return v.date().isoformat()
        if isinstance(v, date):
            return v.isoformat()
        return str(v)

    class Config:
        from_attributes = True

class AuditLogPaginatedResponse(BaseModel):
    total: int
    logs: List[AuditLogResponse]
