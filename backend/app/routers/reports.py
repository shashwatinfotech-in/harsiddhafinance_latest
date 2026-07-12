from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import Any

from app.dependencies import get_db
from app.routers.auth import get_current_user
from app.models.user import User
from app.schemas.report import ReportRequest, ReportResponse
from app.services.report_service import generate_report

router = APIRouter(
    prefix="/api/reports",
    tags=["reports"],
    responses={404: {"description": "Not found"}},
)

@router.get("/types", response_model=list[str])
def get_report_types() -> Any:
    from app.services.report_service import REPORT_REGISTRY
    # Filter out testing mock
    return [k for k in REPORT_REGISTRY.keys() if k != "Mock Report"]

@router.post("/generate", response_model=ReportResponse)
def generate_report_endpoint(
    request: ReportRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
) -> Any:
    try:
        from app.utils.date_validators import validate_report_date, validate_date_range
        
        if request.business_date:
            validate_report_date(request.business_date, "Business date")
            
        validate_date_range(request.start_date, request.end_date)

        return generate_report(db=db, request=request, current_user=current_user)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to generate report: {str(e)}")
