from datetime import date, datetime, timezone
from fastapi import HTTPException
from typing import Union, Optional

def _get_current_date() -> date:
    return datetime.now(timezone.utc).date()

def _to_date(dt: Union[str, date, datetime]) -> date:
    if isinstance(dt, datetime):
        return dt.date()
    if isinstance(dt, str):
        try:
            # Handle ISO formats
            if 'T' in dt:
                return datetime.fromisoformat(dt.replace('Z', '+00:00')).date()
            return datetime.strptime(dt, "%Y-%m-%d").date()
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid date format. Expected YYYY-MM-DD.")
    return dt

def validate_transaction_date(dt: Union[str, date, datetime], field_name: str = "Transaction date") -> None:
    """
    Validates that a transaction date is not in the future.
    Used for loans, payments, capital, etc.
    """
    if not dt:
        return
        
    date_to_check = _to_date(dt)
    if date_to_check > _get_current_date():
        raise HTTPException(status_code=400, detail="Future dates are not allowed.")

def validate_business_date(dt: Union[str, date, datetime]) -> None:
    """
    Validates that a Rokad Mel business date is not in the future.
    """
    if not dt:
        return
        
    date_to_check = _to_date(dt)
    if date_to_check > _get_current_date():
        raise HTTPException(status_code=400, detail="Rokad Mel cannot be generated for a future date.")

def validate_report_date(dt: Union[str, date, datetime], field_name: str = "Report date") -> None:
    """
    Validates that a report date is not in the future.
    """
    if not dt:
        return
        
    date_to_check = _to_date(dt)
    if date_to_check > _get_current_date():
        raise HTTPException(status_code=400, detail="Future dates are not allowed.")

def validate_date_range(start_dt: Union[str, date, datetime, None], end_dt: Union[str, date, datetime, None], allow_future: bool = False) -> None:
    """
    Validates that start date is less than or equal to end date.
    If allow_future is False, also validates that neither are in the future.
    """
    if not allow_future:
        if start_dt:
            validate_report_date(start_dt, "Start date")
        if end_dt:
            validate_report_date(end_dt, "End date")
        
    if start_dt and end_dt:
        if _to_date(start_dt) > _to_date(end_dt):
            raise HTTPException(status_code=400, detail="Start date cannot be after end date.")
