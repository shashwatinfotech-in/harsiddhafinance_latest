from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session
from typing import List
from app.dependencies import get_db
from app.models.user import User
from app.schemas.user import UserCreate, UserUpdate, ChangePasswordRequest
from app.services import user_service
from app.services.auth_service import get_current_user

router = APIRouter(
    prefix="/api/users",
    tags=["Users"]
)

@router.get("")
def list_users(skip: int = 0, limit: int = 100, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    users = user_service.get_users(db, skip=skip, limit=limit)
    users_data = []
    for u in users:
        users_data.append({
            "user_id": u.user_id,
            "full_name": u.full_name,
            "username": u.username,
            "role": u.role,
            "phone": u.phone,
            "is_active": u.is_active,
            "created_at": u.created_at.isoformat() if u.created_at else None
        })
    return {"success": True, "message": "Users fetched successfully", "data": users_data}

@router.get("/{user_id}")
def get_user(user_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    user = user_service.get_user_by_id(db, user_id)
    if not user:
        return JSONResponse(status_code=404, content={"success": False, "message": "User not found"})
        
    return {
        "success": True, 
        "message": "User fetched successfully", 
        "data": {
            "user_id": user.user_id,
            "full_name": user.full_name,
            "username": user.username,
            "role": user.role,
            "phone": user.phone,
            "is_active": user.is_active,
            "created_at": user.created_at.isoformat() if user.created_at else None
        }
    }

@router.post("")
def create_user(user: UserCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    existing = user_service.get_user_by_username(db, user.username)
    if existing:
        return JSONResponse(status_code=400, content={"success": False, "message": "Username already exists"})
        
    new_user = user_service.create_user(db, user)
    return {
        "success": True, 
        "message": "User created successfully", 
        "data": {
            "user_id": new_user.user_id,
            "username": new_user.username
        }
    }

@router.put("/{user_id}")
def update_user(user_id: int, user: UserUpdate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    if user.username:
        existing = user_service.get_user_by_username(db, user.username)
        if existing and existing.user_id != user_id:
            return JSONResponse(status_code=400, content={"success": False, "message": "Username already exists"})
            
    updated = user_service.update_user(db, user_id, user)
    if not updated:
        return JSONResponse(status_code=404, content={"success": False, "message": "User not found"})
        
    return {"success": True, "message": "User updated successfully", "data": {"user_id": updated.user_id}}

@router.patch("/{user_id}/activate")
def activate_user(user_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    updated = user_service.set_user_active_status(db, user_id, True)
    if not updated:
        return JSONResponse(status_code=404, content={"success": False, "message": "User not found"})
    return {"success": True, "message": "User activated successfully", "data": {"user_id": updated.user_id}}

@router.patch("/{user_id}/deactivate")
def deactivate_user(user_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    updated = user_service.set_user_active_status(db, user_id, False)
    if not updated:
        return JSONResponse(status_code=404, content={"success": False, "message": "User not found"})
    return {"success": True, "message": "User deactivated successfully", "data": {"user_id": updated.user_id}}

@router.post("/change-password")
def change_password(request: ChangePasswordRequest, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    success = user_service.change_password(db, current_user.user_id, request)
    if not success:
        return JSONResponse(status_code=400, content={"success": False, "message": "Invalid old password or error updating"})
    return {"success": True, "message": "Password changed successfully", "data": {}}
