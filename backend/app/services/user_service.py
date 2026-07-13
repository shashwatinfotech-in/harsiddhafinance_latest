from sqlalchemy.orm import Session
from typing import List, Optional
from app.models.user import User
from app.schemas.user import UserCreate, UserUpdate, ChangePasswordRequest
from app.core.security import hash_password, verify_password
from app.services.audit_log_service import AuditLogService

def get_user_by_username(db: Session, username: str) -> Optional[User]:
    return db.query(User).filter(User.username == username).first()

def get_user_by_id(db: Session, user_id: int) -> Optional[User]:
    return db.query(User).filter(User.user_id == user_id).first()

def get_users(db: Session, skip: int = 0, limit: int = 100) -> List[User]:
    return db.query(User).offset(skip).limit(limit).all()

def create_user(db: Session, user: UserCreate) -> User:
    hashed_password = hash_password(user.password)
    db_user = User(
        full_name=user.full_name,
        username=user.username,
        password_hash=hashed_password,
        role=user.role,
        phone=user.phone,
        is_active=user.is_active
    )
    db.add(db_user)
    db.flush()
    
    AuditLogService.log(
        db=db, user_id=None, username=None, role=None,
        module="Users", entity_type="User", entity_id=db_user.user_id,
        action="USER_CREATED", event_type="INFO", description=f"User {db_user.username} created",
        new_values={"username": db_user.username, "role": db_user.role, "is_active": db_user.is_active}
    )
    
    db.commit()
    db.refresh(db_user)
    
    return db_user

def update_user(db: Session, user_id: int, user_update: UserUpdate) -> Optional[User]:
    db_user = get_user_by_id(db, user_id)
    if not db_user:
        return None
        
    update_data = user_update.dict(exclude_unset=True)
    old_values = {k: getattr(db_user, k) for k in update_data.keys()}
    
    for key, value in update_data.items():
        setattr(db_user, key, value)
        
    AuditLogService.log(
        db=db, user_id=None, username=None, role=None,
        module="Users", entity_type="User", entity_id=db_user.user_id,
        action="USER_UPDATED", event_type="INFO", description=f"User {db_user.username} updated",
        old_values=old_values, new_values=update_data
    )
    
    db.commit()
    db.refresh(db_user)
    
    return db_user

def set_user_active_status(db: Session, user_id: int, is_active: bool) -> Optional[User]:
    db_user = get_user_by_id(db, user_id)
    if not db_user:
        return None
        
    old_status = db_user.is_active
    db_user.is_active = is_active
    AuditLogService.log(
        db=db, user_id=None, username=None, role=None,
        module="Users", entity_type="User", entity_id=db_user.user_id,
        action="USER_ENABLED" if is_active else "USER_DISABLED", event_type="INFO", 
        description=f"User {db_user.username} {'enabled' if is_active else 'disabled'}",
        old_values={"is_active": old_status}, new_values={"is_active": is_active}
    )
    
    db.commit()
    db.refresh(db_user)
    
    return db_user

def change_password(db: Session, user_id: int, passwords: ChangePasswordRequest) -> bool:
    db_user = get_user_by_id(db, user_id)
    if not db_user:
        return False
        
    if not verify_password(passwords.old_password, db_user.password_hash):
        return False
        
    db_user.password_hash = hash_password(passwords.new_password)
    AuditLogService.log(
        db=db, user_id=None, username=None, role=None,
        module="Users", entity_type="User", entity_id=db_user.user_id,
        action="PASSWORD_CHANGED", event_type="INFO", description=f"Password changed for user {db_user.username}"
    )
    
    db.commit()
    
    return True
