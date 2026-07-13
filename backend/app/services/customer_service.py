from sqlalchemy.orm import Session
from sqlalchemy import desc
from app.models.customer import Customer, CustomerComment
from app.schemas.customer import CustomerCreate, CustomerUpdate, CustomerCommentCreate
from typing import List, Optional, Tuple
from decimal import Decimal
from datetime import datetime

def generate_customer_code(db: Session) -> str:
    from app.services.audit_log_service import AuditLogService
    last_customer = db.query(Customer).order_by(desc(Customer.customer_id)).first()
    if not last_customer:
        return "CUST00001"
    
    last_id = last_customer.customer_id
    next_id = last_id + 1
    return f"CUST{next_id:05d}"

def get_customers(
    db: Session, 
    skip: int = 0, 
    limit: int = 100,
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    search_term: Optional[str] = None
) -> List[Customer]:
    query = db.query(Customer)
    
    if start_date:
        query = query.filter(Customer.created_at >= start_date)
    if end_date:
        query = query.filter(Customer.created_at <= end_date)
        
    if search_term:
        from sqlalchemy import or_, func
        term = f"%{search_term.strip()}%"
        query = query.filter(
            or_(
                Customer.customer_code.ilike(term),
                Customer.first_name.ilike(term),
                Customer.last_name.ilike(term),
                func.concat(Customer.first_name, ' ', Customer.last_name).ilike(term),
                Customer.address.ilike(term)
            )
        )
        
    query = query.order_by(desc(Customer.created_at)) \
      .offset(skip).limit(limit)

    customers = query.all()
    
    from app.services.kpi_service import get_customer_kpi
    
    for customer in customers:
        kpi = get_customer_kpi(db, customer.customer_id)
        customer.loan_count = kpi["total_loans"]
        customer.active_loan_count = kpi["active_loans"]
        customer.total_outstanding = kpi["total_outstanding"]
        customer.interest_till_today = kpi["interest_till_today"]
        
        # Legacy aliases
        customer.total_loans = kpi["total_loans"]
        customer.active_loans = kpi["active_loans"]
        
    return customers

def get_customer_by_id(db: Session, customer_id: int) -> Optional[Customer]:
    customer = db.query(Customer).filter(Customer.customer_id == customer_id).first()
    if not customer:
        return None
        
    from app.services.kpi_service import get_customer_kpi
    kpi = get_customer_kpi(db, customer.customer_id)
    
    customer.loan_count = kpi["total_loans"]
    customer.active_loan_count = kpi["active_loans"]
    customer.total_outstanding = kpi["total_outstanding"]
    customer.interest_till_today = kpi["interest_till_today"]
    
    # Legacy aliases
    customer.total_loans = kpi["total_loans"]
    customer.active_loans = kpi["active_loans"]
    return customer

def create_customer(db: Session, customer: CustomerCreate) -> Customer:
    # 6. VERIFY FOREIGN KEYS
    if customer.created_by is not None:
        from app.models.user import User
        user_exists = db.query(User).filter(User.user_id == customer.created_by).first()
        if not user_exists:
            raise ValueError(f"Foreign key violation: User with ID {customer.created_by} does not exist.")
            
    import uuid
    # Use a temporary unique code to satisfy the unique constraint and avoid race conditions
    temp_code = f"TEMP-{uuid.uuid4().hex[:8]}"
    
    db_customer = Customer(
        customer_code=temp_code,
        first_name=customer.first_name,
        last_name=customer.last_name,
        address=customer.address,
        created_by=customer.created_by
    )
    
    db.add(db_customer)
    db.flush()
    
    # Now assign the actual sequential code using the database-generated primary key
    db_customer.customer_code = f"CUST{db_customer.customer_id:05d}"
    db.flush()
    
    from app.models.user import User
    from app.services.audit_log_service import AuditLogService
    from app.utils.customer_utils import get_customer_full_name
    
    full_name = get_customer_full_name(db_customer)
    
    AuditLogService.log_customer(
        db=db,
        user=db.query(User).filter(User.user_id == customer.created_by).first() if customer.created_by else None,
        action="CUSTOMER_CREATED",
        customer_id=db_customer.customer_id,
        customer_code=db_customer.customer_code,
        description=f"Customer {full_name} created",
        new_values={
            "first_name": db_customer.first_name,
            "last_name": db_customer.last_name,
            "full_name": full_name,
            "address": db_customer.address
        }
    )
    
    db.commit()
    db.refresh(db_customer)
    
    return get_customer_by_id(db, db_customer.customer_id)

def update_customer(db: Session, customer_id: int, customer: CustomerUpdate) -> Optional[Customer]:
    db_customer = db.query(Customer).filter(Customer.customer_id == customer_id).first()
    if not db_customer:
        return None
        
    update_data = customer.dict(exclude_unset=True)
    
    from app.utils.customer_utils import get_customer_full_name
    
    old_values = {
        "first_name": db_customer.first_name,
        "last_name": db_customer.last_name,
        "full_name": get_customer_full_name(db_customer),
        "address": db_customer.address
    }
    
    for key, value in update_data.items():
        setattr(db_customer, key, value)
        
    db.flush()
    new_full_name = get_customer_full_name(db_customer)
    new_values = {
        "first_name": db_customer.first_name,
        "last_name": db_customer.last_name,
        "full_name": new_full_name,
        "address": db_customer.address
    }
        
    from app.services.audit_log_service import AuditLogService
    AuditLogService.log_customer(
        db=db,
        user=None, # In a real scenario we'd want the current_user ID passed here, but we'll leave None since it's not in the signature
        action="CUSTOMER_UPDATED",
        customer_id=db_customer.customer_id,
        customer_code=db_customer.customer_code,
        description=f"Customer {new_full_name} updated",
        old_values=old_values,
        new_values=new_values
    )
    
    db.commit()
    db.refresh(db_customer)
    
    return get_customer_by_id(db, customer_id)

def set_customer_active_status(db: Session, customer_id: int, is_active: bool) -> Optional[Customer]:
    db_customer = db.query(Customer).filter(Customer.customer_id == customer_id).first()
    if not db_customer:
        return None
        
    # is_active column does not exist in DB, so this is a no-op.
    return get_customer_by_id(db, customer_id)

def add_customer_comment(db: Session, customer_id: int, comment: CustomerCommentCreate, user_id: Optional[int] = None) -> CustomerComment:
    db_comment = CustomerComment(
        customer_id=customer_id,
        user_id=user_id,
        comment_text=comment.comment_text
    )
    db.add(db_comment)
    db.flush()
    
    from app.models.user import User
    from app.services.audit_log_service import AuditLogService
    from app.utils.customer_utils import get_customer_full_name
    
    customer = db.query(Customer).filter(Customer.customer_id == customer_id).first()
    user = db.query(User).filter(User.user_id == user_id).first() if user_id else None
    
    customer_full_name = get_customer_full_name(customer) if customer else str(customer_id)
    
    AuditLogService.log_customer(
        db=db,
        user=user,
        action="CUSTOMER_COMMENT_ADDED",
        customer_id=customer_id,
        customer_code=customer.customer_code if customer else "UNKNOWN",
        description=f"Comment added to customer {customer_full_name}",
        new_values={"comment_text": comment.comment_text}
    )
    
    db.commit()
    db.refresh(db_comment)
    return db_comment

def get_customer_comments(db: Session, customer_id: int) -> List[CustomerComment]:
    return db.query(CustomerComment).filter(
        CustomerComment.customer_id == customer_id
    ).order_by(desc(CustomerComment.created_at)).all()
