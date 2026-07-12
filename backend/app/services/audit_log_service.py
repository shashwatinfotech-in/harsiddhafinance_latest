import json
import logging
from typing import Dict, Any, Optional, List
from sqlalchemy.orm import Session
from app.models.audit_log import AuditLog
from app.middleware.request_context import get_request, get_request_id, get_execution_time_ms

logger = logging.getLogger(__name__)

class AuditLogService:

    @staticmethod
    def _compute_changed_fields(old_values: Optional[Dict[str, Any]], new_values: Optional[Dict[str, Any]]) -> List[str]:
        if not old_values or not new_values:
            return []
        changed = []
        for key in new_values:
            if key in old_values and old_values[key] != new_values[key]:
                changed.append(key)
        return changed

    @staticmethod
    def log(
        db: Session,
        user_id: Optional[int],
        username: Optional[str],
        role: Optional[str],
        module: str,
        entity_type: str,
        entity_id: Optional[str],
        action: str,
        event_type: str,
        description: str,
        business_date: Optional[str] = None,
        business_identifier: Optional[str] = None,
        old_values: Optional[Dict[str, Any]] = None,
        new_values: Optional[Dict[str, Any]] = None,
        http_status: Optional[int] = None,
        remarks: Optional[str] = None,
    ):
        """
        Base log method. Executes insert directly into the current transaction.
        If audit logging fails, it intentionally raises an exception to roll back the financial transaction.
        """
        from app.middleware.request_context import get_next_audit_sequence

        req = get_request()
        ip_address = req.client.host if req and req.client else None
        user_agent = req.headers.get("user-agent") if req else None
        request_method = req.method if req else None
        endpoint = str(req.url.path) if req else None
        
        request_id = get_request_id()
        sequence_number = get_next_audit_sequence()
        execution_time_ms = get_execution_time_ms()
        
        changed_fields = AuditLogService._compute_changed_fields(old_values, new_values)

        audit_entry = AuditLog(
            request_id=request_id,
            sequence_number=sequence_number,
            execution_time_ms=execution_time_ms,
            user_id=user_id,
            username=username,
            role=role,
            module=module,
            entity_type=entity_type,
            entity_id=str(entity_id) if entity_id else None,
            business_date=business_date,
            business_identifier=business_identifier,
            action=action,
            event_type=event_type,
            description=description,
            old_values=old_values,
            new_values=new_values,
            changed_fields=changed_fields,
            ip_address=ip_address,
            user_agent=user_agent,
            request_method=request_method,
            endpoint=endpoint,
            http_status=http_status,
            remarks=remarks
        )
        
        db.execute(
            AuditLog.__table__.insert().values(
                request_id=audit_entry.request_id,
                sequence_number=audit_entry.sequence_number,
                execution_time_ms=audit_entry.execution_time_ms,
                user_id=audit_entry.user_id,
                username=audit_entry.username,
                role=audit_entry.role,
                module=audit_entry.module,
                entity_type=audit_entry.entity_type,
                entity_id=audit_entry.entity_id,
                business_date=audit_entry.business_date,
                business_identifier=audit_entry.business_identifier,
                action=audit_entry.action,
                event_type=audit_entry.event_type,
                description=audit_entry.description,
                old_values=audit_entry.old_values,
                new_values=audit_entry.new_values,
                changed_fields=audit_entry.changed_fields,
                ip_address=audit_entry.ip_address,
                user_agent=audit_entry.user_agent,
                request_method=audit_entry.request_method,
                endpoint=audit_entry.endpoint,
                http_status=audit_entry.http_status,
                remarks=audit_entry.remarks
            )
        )
            
    # Specialized Helpers
    
    @staticmethod
    def log_authentication(db: Session, user: Any, action: str, description: str, event_type: str = "INFO", http_status: int = 200):
        AuditLogService.log(
            db=db,
            user_id=user.user_id if user else None,
            username=user.username if user else None,
            role=user.role if user else None,
            module="Authentication",
            entity_type="User",
            entity_id=user.user_id if user else None,
            action=action,
            event_type=event_type,
            description=description,
            http_status=http_status
        )

    @staticmethod
    def log_customer(db: Session, user: Any, action: str, customer_id: int, customer_code: str, description: str, old_values: dict = None, new_values: dict = None, event_type: str = "INFO", http_status: int = 200):
        AuditLogService.log(
            db=db,
            user_id=user.user_id if user else None,
            username=user.username if user else None,
            role=user.role if user else None,
            module="Customers",
            entity_type="Customer",
            entity_id=customer_id,
            business_identifier=customer_code,
            action=action,
            event_type=event_type,
            description=description,
            old_values=old_values,
            new_values=new_values,
            http_status=http_status
        )

    @staticmethod
    def log_loan(db: Session, user: Any, action: str, loan_id: int, loan_number: str, business_date: str, description: str, old_values: dict = None, new_values: dict = None, event_type: str = "INFO", http_status: int = 200):
        AuditLogService.log(
            db=db,
            user_id=user.user_id if user else None,
            username=user.username if user else None,
            role=user.role if user else None,
            module="Loans",
            entity_type="Loan",
            entity_id=loan_id,
            business_date=business_date,
            business_identifier=loan_number,
            action=action,
            event_type=event_type,
            description=description,
            old_values=old_values,
            new_values=new_values,
            http_status=http_status
        )

    @staticmethod
    def log_payment(db: Session, user: Any, action: str, payment_id: int, payment_number: str, loan_number: str, business_date: str, description: str, old_values: dict = None, new_values: dict = None, event_type: str = "INFO", http_status: int = 200):
        AuditLogService.log(
            db=db,
            user_id=user.user_id if user else None,
            username=user.username if user else None,
            role=user.role if user else None,
            module="Payments",
            entity_type="Payment",
            entity_id=payment_id,
            business_date=business_date,
            business_identifier=payment_number,
            action=action,
            event_type=event_type,
            description=description,
            old_values=old_values,
            new_values=new_values,
            http_status=http_status,
            remarks=f"Loan: {loan_number}"
        )

    @staticmethod
    def log_capital(db: Session, user: Any, action: str, transaction_id: int, business_date: str, description: str, old_values: dict = None, new_values: dict = None, event_type: str = "INFO", http_status: int = 200):
        AuditLogService.log(
            db=db,
            user_id=user.user_id if user else None,
            username=user.username if user else None,
            role=user.role if user else None,
            module="Capital",
            entity_type="CapitalTransaction",
            entity_id=transaction_id,
            business_date=business_date,
            action=action,
            event_type=event_type,
            description=description,
            old_values=old_values,
            new_values=new_values,
            http_status=http_status
        )

    @staticmethod
    def log_capital_transaction(db: Session, user: Any, action: str, transaction_id: int, business_date: str, description: str, old_values: dict = None, new_values: dict = None, event_type: str = "INFO", http_status: int = 200):
        AuditLogService.log(
            db=db,
            user_id=user.user_id if user else None,
            username=user.username if user else None,
            role=user.role if user else None,
            module="Capital Transactions",
            entity_type="CapitalTransaction",
            entity_id=transaction_id,
            business_date=business_date,
            action=action,
            event_type=event_type,
            description=description,
            old_values=old_values,
            new_values=new_values,
            http_status=http_status
        )

    @staticmethod
    def log_rokad(db: Session, user: Any, action: str, rokad_id: int, business_date: str, description: str, old_values: dict = None, new_values: dict = None, event_type: str = "INFO", http_status: int = 200):
        AuditLogService.log(
            db=db,
            user_id=user.user_id if user else None,
            username=user.username if user else None,
            role=user.role if user else None,
            module="Rokad Mel",
            entity_type="RokadMel",
            entity_id=rokad_id,
            business_date=business_date,
            action=action,
            event_type=event_type,
            description=description,
            old_values=old_values,
            new_values=new_values,
            http_status=http_status
        )

    @staticmethod
    def log_error(db: Session, user: Any, module: str, action: str, description: str, error_details: str, http_status: int = 500):
        AuditLogService.log(
            db=db,
            user_id=user.user_id if user else None,
            username=user.username if user else None,
            role=user.role if user else None,
            module=module,
            entity_type="System",
            entity_id=None,
            action=action,
            event_type="ERROR",
            description=description,
            remarks=error_details,
            http_status=http_status
        )
