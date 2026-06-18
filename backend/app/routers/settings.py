from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session
from typing import Dict

from app.dependencies import get_db
from app.models.user import User
from app.schemas.settings import SettingsSchema
from app.schemas.common import ApiResponse
from app.services import settings_service
from app.services.auth_service import get_current_user

router = APIRouter(
    prefix="/api/settings",
    tags=["Settings"]
)

@router.get("", response_model=ApiResponse[Dict[str, str]])
def get_settings(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    try:
        settings = settings_service.get_settings(db)
        return ApiResponse(
            success=True,
            message="Settings fetched successfully",
            data=settings
        )
    except Exception as e:
        return JSONResponse(
            status_code=500,
            content={"success": False, "message": f"Failed to fetch settings: {str(e)}"}
        )

@router.put("", response_model=ApiResponse[Dict[str, str]])
def update_settings(
    settings_payload: SettingsSchema,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role != "ADMIN":
        return JSONResponse(
            status_code=403,
            content={"success": False, "message": "Only admins can modify system settings"}
        )
        
    try:
        # Extract non-None fields to update
        update_dict = {k: v for k, v in settings_payload.model_dump().items() if v is not None}
        updated_settings = settings_service.update_settings(db, update_dict)
        return ApiResponse(
            success=True,
            message="Settings updated successfully",
            data=updated_settings
        )
    except ValueError as ve:
        return JSONResponse(
            status_code=400,
            content={"success": False, "message": str(ve)}
        )
    except Exception as e:
        return JSONResponse(
            status_code=500,
            content={"success": False, "message": f"Failed to update settings: {str(e)}"}
        )
