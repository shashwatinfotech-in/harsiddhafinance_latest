from sqlalchemy.orm import Session
from sqlalchemy import desc
from app.models.customer import Customer, CustomerComment
from app.schemas.customer import CustomerCreate, CustomerUpdate, CustomerCommentCreate
from typing import List, Optional, Tuple
from decimal import Decimal
from datetime import datetime

def generate_customer_code(db: Session) -> str:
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
    end_date: Optional[datetime] = None
) -> List[Customer]:
    from app.models.loan import Loan
    from sqlalchemy import func, case
    
    query = db.query(
        Customer,
        func.count(Loan.loan_id).label("loan_count"),
        func.sum(case((Loan.status.in_(["ACTIVE", "OVERDUE"]), 1), else_=0)).label("active_loan_count"),
        func.coalesce(func.sum(Loan.current_principal_amount), 0).label("total_outstanding"),
        func.coalesce(func.sum(Loan.interest_till_today), 0).label("interest_till_today")
    ).outerjoin(Loan, Customer.customer_id == Loan.customer_id)
    
    if start_date:
        query = query.filter(Customer.created_at >= start_date)
    if end_date:
        query = query.filter(Customer.created_at <= end_date)
        
    query = query.group_by(Customer.customer_id) \
      .order_by(desc(Customer.created_at)) \
      .offset(skip).limit(limit)

    results = query.all()
    
    customers = []
    for row in results:
        customer = row[0]
        customer.loan_count = row.loan_count or 0
        customer.active_loan_count = row.active_loan_count or 0
        customer.total_outstanding = Decimal(str(row.total_outstanding))
        customer.interest_till_today = Decimal(str(row.interest_till_today))
        customers.append(customer)
        
    return customers

def get_customer_by_id(db: Session, customer_id: int) -> Optional[Customer]:
    from app.models.loan import Loan
    from sqlalchemy import func, case
    
    query = db.query(
        Customer,
        func.count(Loan.loan_id).label("loan_count"),
        func.sum(case((Loan.status.in_(["ACTIVE", "OVERDUE"]), 1), else_=0)).label("active_loan_count"),
        func.coalesce(func.sum(Loan.current_principal_amount), 0).label("total_outstanding"),
        func.coalesce(func.sum(Loan.interest_till_today), 0).label("interest_till_today")
    ).outerjoin(Loan, Customer.customer_id == Loan.customer_id) \
     .filter(Customer.customer_id == customer_id) \
     .group_by(Customer.customer_id)
     
    row = query.first()
    if not row:
        return None
        
    customer = row[0]
    customer.loan_count = row.loan_count or 0
    customer.active_loan_count = row.active_loan_count or 0
    customer.total_outstanding = Decimal(str(row.total_outstanding))
    customer.interest_till_today = Decimal(str(row.interest_till_today))
    return customer

def create_customer(db: Session, customer: CustomerCreate) -> Customer:
    # 6. VERIFY FOREIGN KEYS
    if customer.created_by is not None:
        from app.models.user import User
        user_exists = db.query(User).filter(User.user_id == customer.created_by).first()
        if not user_exists:
            raise ValueError(f"Foreign key violation: User with ID {customer.created_by} does not exist.")
            
    customer_code = generate_customer_code(db)
    
    db_customer = Customer(
        customer_code=customer_code,
        customer_name=customer.customer_name,
        mobile=customer.mobile,
        email=customer.email,
        aadhaar_number=customer.aadhaar_number,
        pan_number=customer.pan_number,
        address=customer.address,
        created_by=customer.created_by
    )
    
    # 4. VERIFY INSERT LOGIC
    print("Creating customer:")
    print(customer.dict())
    print(f"Generated customer_code: {customer_code}")
    print(f"created_by value: {customer.created_by}")
    print(f"Final SQLAlchemy object: {db_customer.__dict__}")
    
    db.add(db_customer)
    db.commit()
    db.refresh(db_customer)
    return get_customer_by_id(db, db_customer.customer_id)

def update_customer(db: Session, customer_id: int, customer: CustomerUpdate) -> Optional[Customer]:
    db_customer = db.query(Customer).filter(Customer.customer_id == customer_id).first()
    if not db_customer:
        return None
        
    update_data = customer.dict(exclude_unset=True)
    for key, value in update_data.items():
        setattr(db_customer, key, value)
        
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
    db.commit()
    db.refresh(db_comment)
    return db_comment

def get_customer_comments(db: Session, customer_id: int) -> List[CustomerComment]:
    return db.query(CustomerComment).filter(
        CustomerComment.customer_id == customer_id
    ).order_by(desc(CustomerComment.created_at)).all()
