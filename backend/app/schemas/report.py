from pydantic import BaseModel, Field
from typing import List, Optional, Any, Dict
from datetime import date

class ReportFilter(BaseModel):
    label: str
    value: Any

class ReportColumn(BaseModel):
    key: str
    header: str
    align: str = "left"
    width: Optional[str] = None

class ReportSummaryItem(BaseModel):
    label: str
    value: Any
    highlight: bool = False

class ReportMetadata(BaseModel):
    generated_on: str
    generated_time: str
    report_period: Optional[str] = None
    financial_year: str
    generated_by: str
    branch: str = "Head Office"
    report_type: str
    total_records: int

class ReportResponse(BaseModel):
    metadata: ReportMetadata
    filters: List[ReportFilter]
    columns: List[ReportColumn]
    data: List[Dict[str, Any]]
    summary: List[ReportSummaryItem]

class ReportRequest(BaseModel):
    report_type: str
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    business_date: Optional[date] = None
    customer_id: Optional[str] = None
    loan_id: Optional[str] = None
    status: Optional[str] = None
    payment_mode: Optional[str] = None
    user_id: Optional[str] = None
    module: Optional[str] = None
    audit_action: Optional[str] = None
    capital_transaction_type: Optional[str] = None
