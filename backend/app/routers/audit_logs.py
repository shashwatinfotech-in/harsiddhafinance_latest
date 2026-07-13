from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import desc
from typing import Optional
from datetime import datetime

from app.dependencies import get_db
from app.routers.auth import get_current_user
from app.models.audit_log import AuditLog
from app.schemas.audit_log import AuditLogPaginatedResponse, AuditLogResponse

router = APIRouter(
    prefix="/api/audit-logs",
    tags=["Audit Logs"]
)

def require_admin(current_user = Depends(get_current_user)):
    role = getattr(current_user, "role", None)
    if role is None and isinstance(current_user, dict):
        role = current_user.get("role")
    if role != "ADMIN":
        raise HTTPException(status_code=403, detail="Forbidden. Admin access required.")
    return current_user

@router.get("", response_model=AuditLogPaginatedResponse)
def get_audit_logs(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=1000),
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    module: Optional[str] = None,
    action: Optional[str] = None,
    user_id: Optional[int] = None,
    db: Session = Depends(get_db),
    admin_user: dict = Depends(require_admin)
):
    from app.utils.date_validators import validate_date_range
    validate_date_range(start_date, end_date, allow_future=True)

    query = db.query(AuditLog)
    
    if start_date:
        query = query.filter(AuditLog.created_at >= start_date)
    if end_date:
        query = query.filter(AuditLog.created_at <= end_date)
    if module:
        query = query.filter(AuditLog.module == module)
    if action:
        query = query.filter(AuditLog.action == action)
    if user_id:
        query = query.filter(AuditLog.user_id == user_id)
        
    total = query.count()
    logs = query.order_by(desc(AuditLog.created_at)).offset(skip).limit(limit).all()
    
    return {"total": total, "logs": logs}

@router.get("/{audit_id}", response_model=AuditLogResponse)
def get_audit_log(
    audit_id: int,
    db: Session = Depends(get_db),
    admin_user: dict = Depends(require_admin)
):
    log = db.query(AuditLog).filter(AuditLog.audit_id == audit_id).first()
    if not log:
        raise HTTPException(status_code=404, detail="Audit log not found")
    return log
