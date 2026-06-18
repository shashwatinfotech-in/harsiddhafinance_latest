from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session
from app.dependencies import get_db
from app.models.user import User
from app.schemas.auth import LoginRequest
from app.core.security import verify_password, create_access_token
from app.services.auth_service import get_current_user

router = APIRouter(
    prefix="/api/auth",
    tags=["Authentication"]
)

@router.post("/login")
def login(request: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.username == request.username).first()
    
    if not user:
        return JSONResponse(
            status_code=401,
            content={"success": False, "message": "Invalid username or password"}
        )
        
    if not user.is_active:
        return JSONResponse(
            status_code=401,
            content={"success": False, "message": "User account is deactivated"}
        )
        
    valid = verify_password(request.password, user.password_hash)
    if not valid:
        return JSONResponse(
            status_code=401,
            content={"success": False, "message": "Invalid username or password"}
        )
        
    token = create_access_token({
        "user_id": user.user_id,
        "username": user.username,
        "role": user.role
    })
    
    return {
        "success": True,
        "message": "Login successful",
        "data": {
            "access_token": token,
            "token_type": "bearer",
            "expires_in": 86400,
            "user": {
                "user_id": user.user_id,
                "full_name": user.full_name,
                "username": user.username,
                "role": user.role,
                "phone": user.phone
            }
        }
    }

@router.get("/me")
def get_me(current_user: User = Depends(get_current_user)):
    return {
        "success": True,
        "message": "User fetched successfully",
        "data": {
            "user_id": current_user.user_id,
            "full_name": current_user.full_name,
            "username": current_user.username,
            "role": current_user.role,
            "phone": current_user.phone
        }
    }

@router.post("/logout")
def logout():
    return {
        "success": True,
        "message": "Logged out successfully",
        "data": {}
    }
