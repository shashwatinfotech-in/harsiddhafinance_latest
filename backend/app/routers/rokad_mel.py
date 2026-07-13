from fastapi import APIRouter, Depends, Query, HTTPException, Path
from sqlalchemy.orm import Session
from typing import Optional, List
from datetime import date
from app.dependencies import get_db
from app.schemas.rokad_mel import RokadMelResponse, RokadMelListResponse, RokadMelGenerateRequest, DailyTransactionResponse
from app.services import rokad_mel_service
from app.routers.auth import get_current_user
from app.utils.date_validators import validate_business_date

router = APIRouter(
    prefix="/api/rokad-mel",
    tags=["Rokad Mel"]
)

@router.get("", response_model=RokadMelListResponse)
def get_rokad_mels(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=1000),
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Get paginated history of Rokad Mels.
    """
    mels, total = rokad_mel_service.get_rokad_mels(db, skip, limit)
    return RokadMelListResponse(
        rokad_mels=mels,
        total=total,
        page=(skip // limit) + 1 if limit > 0 else 1,
        per_page=limit
    )

@router.get("/{business_date}", response_model=RokadMelResponse)
def get_rokad_mel(
    business_date: date = Path(..., description="The business date in YYYY-MM-DD format"),
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Get the Rokad Mel summary for a specific business date.
    Returns 404 if not generated yet.
    """
    validate_business_date(business_date)
    mel = rokad_mel_service.get_rokad_mel(db, business_date)
    if not mel:
        raise HTTPException(status_code=404, detail="Rokad Mel not found for this date")
    return mel

@router.get("/{business_date}/transactions", response_model=List[DailyTransactionResponse])
def get_daily_transactions(
    business_date: date = Path(..., description="The business date in YYYY-MM-DD format"),
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Get the detailed transaction breakdown for a specific business date.
    """
    validate_business_date(business_date)
    return rokad_mel_service.get_daily_transactions(db, business_date)

@router.post("/generate", response_model=RokadMelResponse)
def generate_rokad_mel(
    request: RokadMelGenerateRequest,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Generate or recalculate the Rokad Mel for a specific business date.
    Fails if the record is already VERIFIED.
    """
    validate_business_date(request.business_date)
    return rokad_mel_service.refresh_business_day(db, request.business_date, current_user.user_id, source="MANUAL_GENERATION", commit=True)

@router.patch("/{business_date}/verify", response_model=RokadMelResponse)
def verify_rokad_mel(
    business_date: date = Path(..., description="The business date in YYYY-MM-DD format"),
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Verify a generated Rokad Mel, locking it from further generation.
    """
    validate_business_date(business_date)
    return rokad_mel_service.verify_rokad_mel(db, business_date, current_user.user_id)
