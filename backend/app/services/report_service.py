from sqlalchemy.orm import Session
from sqlalchemy import func, case, and_
from datetime import datetime, date
from decimal import Decimal
from typing import List, Dict, Any, Optional

from app.schemas.report import (
    ReportRequest, ReportResponse, ReportMetadata, 
    ReportFilter, ReportColumn, ReportSummaryItem
)
from app.models.user import User
from app.models.customer import Customer
from app.models.loan import Loan
from app.models.payment import Payment
from app.models.capital import CapitalMaster, CapitalTransaction
from app.models.audit_log import AuditLog
from app.models.rokad_mel import RokadMel


def _customer_display(first_name: str, last_name: str, code: str) -> str:
    full_name = " ".join(part for part in [first_name, last_name] if part)
    return f"{code} - {full_name}"


def _end_of_day(value: date) -> datetime:
    return datetime.combine(value, datetime.max.time())


def _get_financial_year(dt: datetime) -> str:
    """Returns financial year string like '2026-27'"""
    if dt.month >= 4:
        return f"{dt.year}-{str(dt.year + 1)[2:]}"
    else:
        return f"{dt.year - 1}-{str(dt.year)[2:]}"


def _fmt_currency(value) -> str:
    if value is None:
        return "₹0.00"
    return f"₹{float(value):,.2f}"


def _fmt_date(dt) -> str:
    if dt is None:
        return ""
    if isinstance(dt, str):
        return dt
    return dt.strftime("%d %b %Y")


def _build_base_metadata(request: ReportRequest, current_user: User, report_type: str) -> ReportMetadata:
    now = datetime.now()
    fy = _get_financial_year(now)
    period = None
    if request.start_date and request.end_date:
        period = f"{_fmt_date(request.start_date)} to {_fmt_date(request.end_date)}"
    elif request.business_date:
        period = _fmt_date(request.business_date)
    return ReportMetadata(
        generated_on=now.strftime("%d %b %Y"),
        generated_time=now.strftime("%I:%M %p"),
        financial_year=fy,
        generated_by=current_user.full_name or current_user.username,
        branch="Head Office",
        report_type=report_type,
        report_period=period,
        total_records=0
    )


def _build_date_filters(request: ReportRequest) -> List[ReportFilter]:
    filters = []
    if request.start_date and request.end_date:
        filters.append(ReportFilter(label="Date Range", value=f"{_fmt_date(request.start_date)} to {_fmt_date(request.end_date)}"))
    elif request.business_date:
        filters.append(ReportFilter(label="Business Date", value=_fmt_date(request.business_date)))
    if request.status:
        filters.append(ReportFilter(label="Status", value=request.status))
    if request.payment_mode:
        filters.append(ReportFilter(label="Payment Mode", value=request.payment_mode))
    if request.capital_transaction_type:
        filters.append(ReportFilter(label="Transaction Type", value=request.capital_transaction_type))
    return filters


# ==================== CUSTOMER REPORTS ====================

def _customer_report(db: Session, request: ReportRequest) -> tuple:
    """Customer Report: lists all customers with loan and payment summaries"""
    query = db.query(Customer)
    if request.status:
        query = query.filter(
            db.query(Loan).filter(Loan.customer_id == Customer.customer_id, Loan.status == request.status).exists()
        )
    if request.start_date and request.end_date:
        query = query.filter(
            Customer.created_at >= request.start_date,
            Customer.created_at <= _end_of_day(request.end_date)
        )

    query = query.order_by(Customer.customer_code)
    customers = query.all()

    columns = [
        ReportColumn(key="customer_code", header="Customer Code", width="100"),
        ReportColumn(key="first_name", header="First Name", width="130"),
        ReportColumn(key="last_name", header="Last Name", width="130"),
        ReportColumn(key="address", header="Address", width="200"),
        ReportColumn(key="total_loans", header="Total Loans", align="center", width="80"),
        ReportColumn(key="active_principal", header="Principal", align="right", width="120"),
        ReportColumn(key="active_interest", header="Interest", align="right", width="120"),
        ReportColumn(key="outstanding", header="Outstanding", align="right", width="130"),
        ReportColumn(key="created_at", header="Last Activity", align="center", width="120"),
    ]

    data = []
    total_principal = Decimal("0")
    total_interest = Decimal("0")
    
    from app.services.kpi_service import get_customer_kpi
    
    for row in customers:
        kpi = get_customer_kpi(db, row.customer_id)
        
        # In reports, active_principal usually means total_outstanding minus interest.
        # kpi['total_outstanding'] is principal + interest.
        # Wait, the previous logic was: active_principal = sum of current_principal_amount for active loans
        # Let's see what kpi provides. It provides total_outstanding and interest_till_today.
        # So active_principal = total_outstanding - interest_till_today.
        
        principal = kpi["total_outstanding"] - kpi["interest_till_today"]
        interest = kpi["interest_till_today"]
        outstanding = kpi["total_outstanding"]
        
        total_principal += principal
        total_interest += interest
        
        data.append({
            "customer_code": row.customer_code,
            "first_name": row.first_name or "",
            "last_name": row.last_name or "",
            "address": row.address or "",
            "total_loans": kpi["total_loans"],
            "active_principal": _fmt_currency(principal),
            "active_interest": _fmt_currency(interest),
            "outstanding": _fmt_currency(outstanding),
            "created_at": _fmt_date(row.created_at),
        })

    summary = [
        ReportSummaryItem(label="Total Customers", value=len(data)),
        ReportSummaryItem(label="Total Active Principal", value=_fmt_currency(total_principal), highlight=True),
        ReportSummaryItem(label="Total Accrued Interest", value=_fmt_currency(total_interest)),
        ReportSummaryItem(label="Total Outstanding", value=_fmt_currency(total_principal + total_interest), highlight=True),
    ]
    return columns, data, summary


def _customer_ledger(db: Session, request: ReportRequest) -> tuple:
    """Customer Ledger: payments for a specific customer's loans"""
    query = db.query(
        Payment.payment_number,
        Payment.payment_date,
        Payment.amount_paid,
        Payment.principal_component,
        Payment.interest_component,
        Payment.payment_type,
        Payment.payment_mode,
        Payment.principal_before,
        Payment.principal_after,
        Loan.loan_number,
        Customer.customer_code,
        Customer.first_name,
        Customer.last_name,
    ).join(Loan, Loan.loan_id == Payment.loan_id).join(Customer, Customer.customer_id == Loan.customer_id)

    if request.customer_id:
        query = query.filter(Customer.customer_id == int(request.customer_id))
    if request.loan_id:
        query = query.filter(Loan.loan_id == int(request.loan_id))
    if request.start_date and request.end_date:
        query = query.filter(Payment.payment_date >= request.start_date, Payment.payment_date <= _end_of_day(request.end_date))
    if request.payment_mode:
        query = query.filter(Payment.payment_mode == request.payment_mode)

    query = query.order_by(Payment.payment_date.asc())
    rows = query.all()

    columns = [
        ReportColumn(key="payment_date", header="Date", align="center", width="110"),
        ReportColumn(key="loan_number", header="Loan No.", width="120"),
        ReportColumn(key="payment_number", header="Receipt No.", width="120"),
        ReportColumn(key="amount_paid", header="Amount Paid", align="right", width="120"),
        ReportColumn(key="principal_component", header="Principal", align="right", width="110"),
        ReportColumn(key="interest_component", header="Interest", align="right", width="110"),
        ReportColumn(key="payment_type", header="Type", align="center", width="90"),
        ReportColumn(key="payment_mode", header="Mode", align="center", width="100"),
        ReportColumn(key="principal_after", header="Balance Principal", align="right", width="130"),
    ]

    data = []
    total_paid = Decimal("0")
    total_principal = Decimal("0")
    total_interest = Decimal("0")
    for row in rows:
        paid = Decimal(str(row.amount_paid or 0))
        princ = Decimal(str(row.principal_component or 0))
        intr = Decimal(str(row.interest_component or 0))
        total_paid += paid
        total_principal += princ
        total_interest += intr
        data.append({
            "payment_date": _fmt_date(row.payment_date),
            "loan_number": row.loan_number,
            "payment_number": row.payment_number,
            "amount_paid": _fmt_currency(paid),
            "principal_component": _fmt_currency(princ),
            "interest_component": _fmt_currency(intr),
            "payment_type": row.payment_type,
            "payment_mode": row.payment_mode,
            "principal_after": _fmt_currency(row.principal_after),
        })

    summary = [
        ReportSummaryItem(label="Total Transactions", value=len(data)),
        ReportSummaryItem(label="Total Amount Paid", value=_fmt_currency(total_paid), highlight=True),
        ReportSummaryItem(label="Principal Recovered", value=_fmt_currency(total_principal)),
        ReportSummaryItem(label="Interest Collected", value=_fmt_currency(total_interest)),
    ]
    return columns, data, summary


def _customer_statement(db: Session, request: ReportRequest) -> tuple:
    """Customer Statement: current loan positions for a customer"""
    query = db.query(Loan, Customer).join(Customer, Customer.customer_id == Loan.customer_id)

    if request.customer_id:
        query = query.filter(Loan.customer_id == int(request.customer_id))
    if request.status:
        query = query.filter(Loan.status == request.status)

    query = query.order_by(Loan.loan_date.desc())
    rows = query.all()

    columns = [
        ReportColumn(key="loan_number", header="Loan No", width="110"),
        ReportColumn(key="customer", header="Customer", width="260"),
        ReportColumn(key="loan_date", header="Loan Date", align="center", width="120"),
        ReportColumn(key="principal_amount", header="Principal", align="right", width="130"),
        ReportColumn(key="outstanding", header="Outstanding", align="right", width="130"),
        ReportColumn(key="total_amount_collected", header="Collected", align="right", width="130"),
        ReportColumn(key="status", header="Status", align="center", width="110"),
    ]

    data = []
    total_principal = Decimal("0")
    total_interest = Decimal("0")
    total_outstanding = Decimal("0")
    total_collected = Decimal("0")
    weighted_rate_total = Decimal("0")
    
    from app.services.loan_service import _enrich_loan
    
    for loan, customer in rows:
        enriched = _enrich_loan(loan, customer.first_name, customer.last_name, customer.customer_code)
        
        principal = Decimal(str(enriched.principal_amount))
        balance = Decimal(str(enriched.current_principal_amount))
        interest = Decimal(str(enriched.interest_till_today))
        outstanding = balance + interest
        collected = Decimal(str(enriched.total_amount_collected))
        rate = Decimal(str(enriched.annual_interest_rate))
        
        total_principal += principal
        total_interest += interest
        total_outstanding += outstanding
        total_collected += collected
        weighted_rate_total += rate
        
        data.append({
            "loan_number": enriched.loan_number,
            "customer": _customer_display(customer.first_name, customer.last_name, customer.customer_code),
            "principal_amount": _fmt_currency(principal),
            "outstanding": _fmt_currency(outstanding),
            "total_amount_collected": _fmt_currency(collected),
            "loan_date": _fmt_date(enriched.loan_date),
            "status": enriched.status,
            "detail_interest_rate": f"{float(rate):.2f}%",
            "detail_accrued_interest": _fmt_currency(interest),
            "detail_balance_principal": _fmt_currency(balance),
            "detail_last_payment_date": _fmt_date(enriched.last_payment_date),
        })

    average_rate = (weighted_rate_total / Decimal(len(data))) if data else Decimal("0")
    summary = [
        ReportSummaryItem(label="Total Loans", value=len(data)),
        ReportSummaryItem(label="Total Principal", value=_fmt_currency(total_principal)),
        ReportSummaryItem(label="Accrued Interest", value=_fmt_currency(total_interest)),
        ReportSummaryItem(label="Total Outstanding", value=_fmt_currency(total_outstanding), highlight=True),
        ReportSummaryItem(label="Total Collected", value=_fmt_currency(total_collected)),
        ReportSummaryItem(label="Average Interest Rate", value=f"{float(average_rate):.2f}%"),
    ]
    return columns, data, summary


# ==================== LOAN REPORTS ====================

def _loan_report(db: Session, request: ReportRequest, status_filter: Optional[str] = None) -> tuple:
    """Generic loan report with optional status filter"""
    query = db.query(Loan, Customer).join(Customer, Customer.customer_id == Loan.customer_id)

    if status_filter:
        query = query.filter(Loan.status == status_filter)
    elif request.status:
        query = query.filter(Loan.status == request.status)
    
    if request.customer_id:
        query = query.filter(Loan.customer_id == int(request.customer_id))
    if request.start_date and request.end_date:
        query = query.filter(Loan.loan_date >= request.start_date, Loan.loan_date <= _end_of_day(request.end_date))

    query = query.order_by(Loan.loan_date.desc())
    rows = query.all()

    columns = [
        ReportColumn(key="loan_number", header="Loan No.", width="105"),
        ReportColumn(key="customer_code", header="Customer Code", width="100"),
        ReportColumn(key="first_name", header="First Name", width="120"),
        ReportColumn(key="last_name", header="Last Name", width="120"),
        ReportColumn(key="principal_amount", header="Principal", align="right", width="115"),
        ReportColumn(key="current_principal", header="Balance", align="right", width="110"),
        ReportColumn(key="rate", header="Rate %", align="center", width="80"),
        ReportColumn(key="interest_accrued", header="Interest", align="right", width="105"),
        ReportColumn(key="outstanding", header="Outstanding", align="right", width="120"),
        ReportColumn(key="collected", header="Collected", align="right", width="110"),
        ReportColumn(key="loan_date", header="Loan Date", align="center", width="100"),
        ReportColumn(key="due_date", header="Due Date", align="center", width="100"),
        ReportColumn(key="status", header="Status", align="center", width="90"),
    ]

    data = []
    total_principal = Decimal("0")
    total_outstanding = Decimal("0")
    total_collected = Decimal("0")
    
    from app.services.loan_service import _enrich_loan
    
    for loan, customer in rows:
        enriched = _enrich_loan(loan, customer.first_name, customer.last_name, customer.customer_code)
        
        balance = Decimal(str(enriched.current_principal_amount))
        interest = Decimal(str(enriched.interest_till_today))
        outstanding = balance + interest
        collected = Decimal(str(enriched.total_amount_collected))
        original = Decimal(str(enriched.principal_amount))
        
        total_principal += original
        total_outstanding += outstanding
        total_collected += collected
        
        data.append({
            "loan_number": enriched.loan_number,
            "customer_code": customer.customer_code,
            "first_name": customer.first_name or "",
            "last_name": customer.last_name or "",
            "principal_amount": _fmt_currency(original),
            "current_principal": _fmt_currency(balance),
            "rate": f"{float(enriched.annual_interest_rate):.2f}%",
            "interest_accrued": _fmt_currency(interest),
            "outstanding": _fmt_currency(outstanding),
            "collected": _fmt_currency(collected),
            "loan_date": _fmt_date(enriched.loan_date),
            "due_date": _fmt_date(enriched.tentative_return_date),
            "status": enriched.status,
        })

    summary = [
        ReportSummaryItem(label="Total Loans", value=len(data)),
        ReportSummaryItem(label="Total Principal Disbursed", value=_fmt_currency(total_principal)),
        ReportSummaryItem(label="Total Outstanding", value=_fmt_currency(total_outstanding), highlight=True),
        ReportSummaryItem(label="Total Collected", value=_fmt_currency(total_collected)),
    ]
    return columns, data, summary


def _overdue_loans(db: Session, request: ReportRequest) -> tuple:
    """Overdue loans: ACTIVE loans past their tentative return date"""
    today = date.today()
    query = db.query(Loan, Customer).join(Customer, Customer.customer_id == Loan.customer_id).filter(
        Loan.status == "ACTIVE",
        Loan.tentative_return_date < datetime.combine(today, datetime.min.time())
    )

    if request.customer_id:
        query = query.filter(Loan.customer_id == int(request.customer_id))

    query = query.order_by(Loan.tentative_return_date.asc())
    rows = query.all()

    columns = [
        ReportColumn(key="loan_number", header="Loan No.", width="110"),
        ReportColumn(key="customer_code", header="Customer Code", width="100"),
        ReportColumn(key="first_name", header="First Name", width="130"),
        ReportColumn(key="last_name", header="Last Name", width="130"),
        ReportColumn(key="principal_amount", header="Principal", align="right", width="130"),
        ReportColumn(key="outstanding", header="Outstanding", align="right", width="130"),
        ReportColumn(key="due_date", header="Due Date", align="center", width="120"),
        ReportColumn(key="overdue_days", header="Overdue Days", align="center", width="110"),
    ]

    data = []
    total_outstanding = Decimal("0")
    
    from app.services.loan_service import _enrich_loan
    
    for loan, customer in rows:
        enriched = _enrich_loan(loan, customer.first_name, customer.last_name, customer.customer_code)
        
        balance = Decimal(str(enriched.current_principal_amount))
        interest = Decimal(str(enriched.interest_till_today))
        outstanding = balance + interest
        total_outstanding += outstanding
        
        due_value = enriched.tentative_return_date
        due_date = due_value.date() if hasattr(due_value, "date") else due_value or today
        overdue_days = (today - due_date).days
        
        data.append({
            "loan_number": enriched.loan_number,
            "customer_code": customer.customer_code,
            "first_name": customer.first_name or "",
            "last_name": customer.last_name or "",
            "principal_amount": _fmt_currency(enriched.principal_amount),
            "outstanding": _fmt_currency(outstanding),
            "due_date": _fmt_date(enriched.tentative_return_date),
            "overdue_days": overdue_days,
        })

    summary = [
        ReportSummaryItem(label="Overdue Loans", value=len(data)),
        ReportSummaryItem(label="Total Overdue Outstanding", value=_fmt_currency(total_outstanding), highlight=True),
    ]
    return columns, data, summary


def _loan_statement(db: Session, request: ReportRequest) -> tuple:
    """Loan Statement: payment history for a specific loan"""
    return _customer_ledger(db, request)


# ==================== PAYMENT REPORTS ====================

def _payment_report(db: Session, request: ReportRequest) -> tuple:
    """Payment Report: all payment transactions"""
    query = db.query(
        Payment.payment_number,
        Payment.payment_date,
        Payment.amount_paid,
        Payment.principal_component,
        Payment.interest_component,
        Payment.payment_type,
        Payment.payment_mode,
        Payment.reference_number,
        Loan.loan_number,
        Customer.first_name,
        Customer.last_name,
        Customer.customer_code,
    ).join(Loan, Loan.loan_id == Payment.loan_id).join(Customer, Customer.customer_id == Loan.customer_id)

    if request.start_date and request.end_date:
        query = query.filter(Payment.payment_date >= request.start_date, Payment.payment_date <= _end_of_day(request.end_date))
    if request.customer_id:
        query = query.filter(Customer.customer_id == int(request.customer_id))
    if request.loan_id:
        query = query.filter(Loan.loan_id == int(request.loan_id))
    if request.payment_mode:
        query = query.filter(Payment.payment_mode == request.payment_mode)

    query = query.order_by(Payment.payment_date.desc())
    rows = query.all()

    columns = [
        ReportColumn(key="payment_date", header="Date", align="center", width="105"),
        ReportColumn(key="payment_number", header="Receipt No.", width="115"),
        ReportColumn(key="customer_code", header="Customer Code", width="100"),
        ReportColumn(key="first_name", header="First Name", width="120"),
        ReportColumn(key="last_name", header="Last Name", width="120"),
        ReportColumn(key="loan_number", header="Loan No.", width="105"),
        ReportColumn(key="amount_paid", header="Amount Paid", align="right", width="115"),
        ReportColumn(key="principal_component", header="Principal", align="right", width="110"),
        ReportColumn(key="interest_component", header="Interest", align="right", width="110"),
        ReportColumn(key="payment_type", header="Type", align="center", width="90"),
        ReportColumn(key="payment_mode", header="Mode", align="center", width="95"),
    ]

    data = []
    total_paid = Decimal("0")
    total_principal = Decimal("0")
    total_interest = Decimal("0")
    for row in rows:
        paid = Decimal(str(row.amount_paid or 0))
        princ = Decimal(str(row.principal_component or 0))
        intr = Decimal(str(row.interest_component or 0))
        total_paid += paid
        total_principal += princ
        total_interest += intr
        data.append({
            "payment_date": _fmt_date(row.payment_date),
            "payment_number": row.payment_number,
            "customer_code": row.customer_code,
            "first_name": row.first_name or "",
            "last_name": row.last_name or "",
            "loan_number": row.loan_number,
            "amount_paid": _fmt_currency(paid),
            "principal_component": _fmt_currency(princ),
            "interest_component": _fmt_currency(intr),
            "payment_type": row.payment_type,
            "payment_mode": row.payment_mode,
        })

    summary = [
        ReportSummaryItem(label="Total Transactions", value=len(data)),
        ReportSummaryItem(label="Total Amount Collected", value=_fmt_currency(total_paid), highlight=True),
        ReportSummaryItem(label="Principal Recovered", value=_fmt_currency(total_principal)),
        ReportSummaryItem(label="Interest Collected", value=_fmt_currency(total_interest)),
    ]
    return columns, data, summary


def _collection_summary(db: Session, request: ReportRequest) -> tuple:
    """Collection Summary: aggregated by mode"""
    query = db.query(
        Payment.payment_mode,
        func.count(Payment.payment_id).label("count"),
        func.sum(Payment.amount_paid).label("total"),
        func.sum(Payment.principal_component).label("principal"),
        func.sum(Payment.interest_component).label("interest"),
    )

    if request.start_date and request.end_date:
        query = query.filter(Payment.payment_date >= request.start_date, Payment.payment_date <= _end_of_day(request.end_date))

    query = query.group_by(Payment.payment_mode).order_by(Payment.payment_mode)
    rows = query.all()

    columns = [
        ReportColumn(key="payment_mode", header="Payment Mode"),
        ReportColumn(key="count", header="Transactions", align="center"),
        ReportColumn(key="total_collected", header="Total Collected", align="right"),
        ReportColumn(key="principal_recovered", header="Principal", align="right"),
        ReportColumn(key="interest_collected", header="Interest", align="right"),
    ]

    data = []
    grand_total = Decimal("0")
    for row in rows:
        total = Decimal(str(row.total or 0))
        grand_total += total
        data.append({
            "payment_mode": row.payment_mode,
            "count": row.count,
            "total_collected": _fmt_currency(total),
            "principal_recovered": _fmt_currency(row.principal),
            "interest_collected": _fmt_currency(row.interest),
        })

    summary = [
        ReportSummaryItem(label="Total Modes", value=len(data)),
        ReportSummaryItem(label="Grand Total Collected", value=_fmt_currency(grand_total), highlight=True),
    ]
    return columns, data, summary


def _interest_collection_report(db: Session, request: ReportRequest) -> tuple:
    """Interest Collection Report"""
    query = db.query(
        Payment.payment_date,
        Payment.payment_number,
        Payment.interest_component,
        Payment.payment_mode,
        Loan.loan_number,
        Loan.annual_interest_rate,
        Customer.first_name,
        Customer.last_name,
        Customer.customer_code,
    ).join(Loan, Loan.loan_id == Payment.loan_id).join(Customer, Customer.customer_id == Loan.customer_id).filter(
        Payment.interest_component > 0
    )

    if request.start_date and request.end_date:
        query = query.filter(Payment.payment_date >= request.start_date, Payment.payment_date <= _end_of_day(request.end_date))

    query = query.order_by(Payment.payment_date.desc())
    rows = query.all()

    columns = [
        ReportColumn(key="payment_date", header="Date", align="center", width="115"),
        ReportColumn(key="payment_number", header="Receipt No.", width="130"),
        ReportColumn(key="customer_code", header="Customer Code", width="100"),
        ReportColumn(key="first_name", header="First Name", width="120"),
        ReportColumn(key="last_name", header="Last Name", width="120"),
        ReportColumn(key="loan_number", header="Loan No.", width="120"),
        ReportColumn(key="rate", header="Rate %", align="center", width="90"),
        ReportColumn(key="interest_collected", header="Interest Collected", align="right", width="150"),
        ReportColumn(key="payment_mode", header="Mode", align="center", width="110"),
    ]

    data = []
    total_interest = Decimal("0")
    for row in rows:
        interest = Decimal(str(row.interest_component or 0))
        total_interest += interest
        data.append({
            "payment_date": _fmt_date(row.payment_date),
            "payment_number": row.payment_number,
            "customer_code": row.customer_code,
            "first_name": row.first_name or "",
            "last_name": row.last_name or "",
            "loan_number": row.loan_number,
            "rate": f"{float(row.annual_interest_rate):.2f}%",
            "interest_collected": _fmt_currency(interest),
            "payment_mode": row.payment_mode,
        })

    summary = [
        ReportSummaryItem(label="Total Transactions", value=len(data)),
        ReportSummaryItem(label="Total Interest Collected", value=_fmt_currency(total_interest), highlight=True),
    ]
    return columns, data, summary


# ==================== CAPITAL REPORTS ====================

def _capital_report(db: Session, request: ReportRequest) -> tuple:
    """Capital Report: current capital summary"""
    capital = db.query(CapitalMaster).first()

    columns = [
        ReportColumn(key="label", header="Item"),
        ReportColumn(key="value", header="Amount", align="right"),
    ]

    total_capital = Decimal(str(capital.total_capital)) if capital else Decimal("0")
    available_capital = Decimal(str(capital.available_capital)) if capital else Decimal("0")
    deployed = total_capital - available_capital

    data = [
        {"label": "Total Capital", "value": _fmt_currency(total_capital)},
        {"label": "Capital Deployed (Loans Outstanding)", "value": _fmt_currency(deployed)},
        {"label": "Available Capital", "value": _fmt_currency(available_capital)},
    ]

    summary = [
        ReportSummaryItem(label="Total Capital", value=_fmt_currency(total_capital), highlight=True),
        ReportSummaryItem(label="Capital Deployed", value=_fmt_currency(deployed)),
        ReportSummaryItem(label="Available Capital", value=_fmt_currency(available_capital)),
    ]
    return columns, data, summary


def _capital_transaction_report(db: Session, request: ReportRequest) -> tuple:
    """Capital Transaction Report"""
    query = db.query(CapitalTransaction)

    if request.start_date and request.end_date:
        query = query.filter(
            CapitalTransaction.created_at >= request.start_date,
            CapitalTransaction.created_at <= _end_of_day(request.end_date)
        )
    if request.capital_transaction_type:
        query = query.filter(CapitalTransaction.transaction_type == request.capital_transaction_type)

    query = query.order_by(CapitalTransaction.created_at.desc())
    rows = query.all()

    columns = [
        ReportColumn(key="created_at", header="Date", align="center"),
        ReportColumn(key="transaction_type", header="Type"),
        ReportColumn(key="amount", header="Amount", align="right"),
        ReportColumn(key="balance_before", header="Balance Before", align="right"),
        ReportColumn(key="balance_after", header="Balance After", align="right"),
        ReportColumn(key="reference_type", header="Reference"),
    ]

    data = []
    total_in = Decimal("0")
    total_out = Decimal("0")
    for row in rows:
        amt = Decimal(str(row.amount or 0))
        if row.transaction_type in ("CAPITAL_ADDED",):
            total_in += amt
        else:
            total_out += amt
        data.append({
            "created_at": _fmt_date(row.created_at),
            "transaction_type": row.transaction_type,
            "amount": _fmt_currency(amt),
            "balance_before": _fmt_currency(row.balance_before),
            "balance_after": _fmt_currency(row.balance_after),
            "reference_type": row.reference_type or "-",
        })

    summary = [
        ReportSummaryItem(label="Total Transactions", value=len(data)),
        ReportSummaryItem(label="Total Capital Added", value=_fmt_currency(total_in)),
        ReportSummaryItem(label="Total Capital Deployed", value=_fmt_currency(total_out), highlight=True),
    ]
    return columns, data, summary


def _capital_movement_summary(db: Session, request: ReportRequest) -> tuple:
    """Capital Movement Summary: aggregated by type"""
    query = db.query(
        CapitalTransaction.transaction_type,
        func.count(CapitalTransaction.transaction_id).label("count"),
        func.sum(CapitalTransaction.amount).label("total"),
    )

    if request.start_date and request.end_date:
        query = query.filter(
            CapitalTransaction.created_at >= request.start_date,
            CapitalTransaction.created_at <= _end_of_day(request.end_date)
        )

    query = query.group_by(CapitalTransaction.transaction_type)
    rows = query.all()

    columns = [
        ReportColumn(key="transaction_type", header="Transaction Type"),
        ReportColumn(key="count", header="Count", align="center"),
        ReportColumn(key="total", header="Total Amount", align="right"),
    ]

    data = []
    for row in rows:
        data.append({
            "transaction_type": row.transaction_type,
            "count": row.count,
            "total": _fmt_currency(row.total),
        })

    summary = [
        ReportSummaryItem(label="Total Entries", value=len(data)),
    ]
    return columns, data, summary


# ==================== ROKAD MEL REPORTS ====================

def _rokad_mel_report(db: Session, request: ReportRequest, verified_only: bool = False) -> tuple:
    """Rokad Mel Report"""
    from app.models.rokad_mel import RokadMel, RokadMelStatus
    query = db.query(RokadMel)

    if request.business_date:
        query = query.filter(RokadMel.business_date == request.business_date)
    elif request.start_date and request.end_date:
        query = query.filter(
            RokadMel.business_date >= request.start_date,
            RokadMel.business_date <= request.end_date
        )
    if verified_only:
        query = query.filter(RokadMel.status == RokadMelStatus.VERIFIED)

    query = query.order_by(RokadMel.business_date.desc())
    rows = query.all()

    columns = [
        ReportColumn(key="business_date", header="Business Date", align="center"),
        ReportColumn(key="opening_balance", header="Opening Balance", align="right"),
        ReportColumn(key="loan_collection", header="Collections In", align="right"),
        ReportColumn(key="loan_disbursed", header="Loans Disbursed", align="right"),
        ReportColumn(key="capital_added", header="Capital Added", align="right"),
        ReportColumn(key="capital_removed", header="Capital Removed", align="right"),
        ReportColumn(key="closing_balance", header="Closing Balance", align="right"),
        ReportColumn(key="status", header="Status", align="center"),
    ]

    data = []
    total_collections = Decimal("0")
    total_loans = Decimal("0")
    for row in rows:
        coll = Decimal(str(row.loan_collection or 0))
        loans = Decimal(str(row.loan_disbursed or 0))
        total_collections += coll
        total_loans += loans
        data.append({
            "business_date": str(row.business_date),
            "opening_balance": _fmt_currency(row.opening_balance),
            "loan_collection": _fmt_currency(coll),
            "loan_disbursed": _fmt_currency(loans),
            "capital_added": _fmt_currency(row.capital_added),
            "capital_removed": _fmt_currency(row.capital_removed),
            "closing_balance": _fmt_currency(row.closing_balance),
            "status": row.status.value if row.status else "DRAFT",
        })

    summary = [
        ReportSummaryItem(label="Total Days", value=len(data)),
        ReportSummaryItem(label="Total Collections", value=_fmt_currency(total_collections), highlight=True),
        ReportSummaryItem(label="Total Loans Disbursed", value=_fmt_currency(total_loans)),
    ]
    return columns, data, summary


# ==================== FINANCIAL REPORTS ====================

def _outstanding_report(db: Session, request: ReportRequest) -> tuple:
    """Outstanding Report: all active loans with outstanding amounts"""
    return _loan_report(db, request, status_filter="ACTIVE")


def _interest_due_report(db: Session, request: ReportRequest) -> tuple:
    """Interest Due Report"""
    query = db.query(
        Loan.loan_number,
        Loan.annual_interest_rate,
        Loan.total_interest_accrued,
        Loan.total_amount_collected,
        Loan.last_payment_date,
        Customer.first_name,
        Customer.last_name,
        Customer.customer_code,
    ).join(Customer, Customer.customer_id == Loan.customer_id).filter(
        Loan.status == "ACTIVE",
        Loan.total_interest_accrued > 0
    ).order_by(Loan.total_interest_accrued.desc())

    rows = query.all()

    columns = [
        ReportColumn(key="loan_number", header="Loan No.", width="120"),
        ReportColumn(key="customer_code", header="Customer Code", width="100"),
        ReportColumn(key="first_name", header="First Name", width="130"),
        ReportColumn(key="last_name", header="Last Name", width="130"),
        ReportColumn(key="rate", header="Rate %", align="center", width="90"),
        ReportColumn(key="interest_accrued", header="Interest Due", align="right", width="140"),
        ReportColumn(key="total_collected", header="Total Collected", align="right", width="140"),
        ReportColumn(key="last_payment_date", header="Last Payment", align="center", width="130"),
    ]

    data = []
    total_due = Decimal("0")
    for row in rows:
        interest = Decimal(str(row.total_interest_accrued or 0))
        total_due += interest
        data.append({
            "loan_number": row.loan_number,
            "customer_code": row.customer_code,
            "first_name": row.first_name or "",
            "last_name": row.last_name or "",
            "rate": f"{float(row.annual_interest_rate):.2f}%",
            "interest_accrued": _fmt_currency(interest),
            "total_collected": _fmt_currency(row.total_amount_collected),
            "last_payment_date": _fmt_date(row.last_payment_date),
        })

    summary = [
        ReportSummaryItem(label="Loans with Interest Due", value=len(data)),
        ReportSummaryItem(label="Total Interest Due", value=_fmt_currency(total_due), highlight=True),
    ]
    return columns, data, summary


def _cash_flow_report(db: Session, request: ReportRequest) -> tuple:
    """Cash Flow Report: inflows (payments) vs outflows (loan disbursals) in a period"""
    # Inflows = payments received
    pay_query = db.query(
        func.sum(Payment.amount_paid).label("total_in"),
        func.sum(Payment.principal_component).label("principal_in"),
        func.sum(Payment.interest_component).label("interest_in"),
    )
    if request.start_date and request.end_date:
        pay_query = pay_query.filter(Payment.payment_date >= request.start_date, Payment.payment_date <= _end_of_day(request.end_date))
    pay = pay_query.first()

    # Outflows = loans disbursed in period
    loan_query = db.query(func.sum(Loan.principal_amount).label("total_out"), func.count(Loan.loan_id).label("loan_count"))
    if request.start_date and request.end_date:
        loan_query = loan_query.filter(Loan.loan_date >= request.start_date, Loan.loan_date <= _end_of_day(request.end_date))
    loans = loan_query.first()

    total_in = Decimal(str(pay.total_in or 0))
    total_out = Decimal(str(loans.total_out or 0))
    net = total_in - total_out

    columns = [
        ReportColumn(key="label", header="Cash Flow Item"),
        ReportColumn(key="value", header="Amount", align="right"),
    ]
    data = [
        {"label": "Total Collections (Inflow)", "value": _fmt_currency(total_in)},
        {"label": "  - Principal Recovered", "value": _fmt_currency(pay.principal_in)},
        {"label": "  - Interest Collected", "value": _fmt_currency(pay.interest_in)},
        {"label": "Loans Disbursed (Outflow)", "value": _fmt_currency(total_out)},
        {"label": "Net Cash Flow", "value": _fmt_currency(net)},
    ]

    summary = [
        ReportSummaryItem(label="Total Inflow", value=_fmt_currency(total_in), highlight=True),
        ReportSummaryItem(label="Total Outflow", value=_fmt_currency(total_out)),
        ReportSummaryItem(label="Net Cash Flow", value=_fmt_currency(net), highlight=(net >= 0)),
    ]
    return columns, data, summary


def _collection_report(db: Session, request: ReportRequest) -> tuple:
    """Collection Report: same as payment report"""
    return _payment_report(db, request)


# ==================== AUDIT REPORTS ====================

def _audit_log_report(db: Session, request: ReportRequest) -> tuple:
    """Audit Log Report"""
    query = db.query(AuditLog)

    if request.start_date and request.end_date:
        query = query.filter(
            AuditLog.created_at >= request.start_date,
            AuditLog.created_at <= _end_of_day(request.end_date)
        )
    if request.module:
        query = query.filter(AuditLog.module == request.module)
    if request.audit_action:
        query = query.filter(AuditLog.action == request.audit_action)
    if request.user_id:
        query = query.filter(AuditLog.user_id == int(request.user_id))

    query = query.order_by(AuditLog.created_at.desc()).limit(500)
    rows = query.all()

    columns = [
        ReportColumn(key="created_at", header="Timestamp", align="center", width="140"),
        ReportColumn(key="username", header="User", width="120"),
        ReportColumn(key="module", header="Module", align="center", width="95"),
        ReportColumn(key="action", header="Action", align="center", width="95"),
        ReportColumn(key="entity_type", header="Entity", align="center", width="100"),
        ReportColumn(key="entity_id", header="Entity ID", align="center", width="90"),
        ReportColumn(key="description", header="Description", width="250"),
        ReportColumn(key="ip_address", header="IP Address", width="120"),
    ]

    data = []
    for row in rows:
        data.append({
            "created_at": row.created_at.strftime("%d %b %Y %H:%M") if row.created_at else "",
            "username": row.username or "-",
            "module": row.module or "-",
            "action": row.action or "-",
            "entity_type": row.entity_type or "-",
            "entity_id": row.entity_id or "-",
            "description": (row.description or "")[:80],
            "ip_address": row.ip_address or "-",
        })

    summary = [
        ReportSummaryItem(label="Total Audit Events", value=len(data)),
    ]
    return columns, data, summary


def _user_activity_report(db: Session, request: ReportRequest) -> tuple:
    """User Activity Report: summarized by user"""
    query = db.query(
        AuditLog.username,
        AuditLog.user_id,
        func.count(AuditLog.audit_id).label("total_actions"),
        func.max(AuditLog.created_at).label("last_active"),
    ).group_by(AuditLog.user_id, AuditLog.username)

    if request.start_date and request.end_date:
        query = query.filter(
            AuditLog.created_at >= request.start_date,
            AuditLog.created_at <= _end_of_day(request.end_date)
        )
    if request.user_id:
        query = query.filter(AuditLog.user_id == int(request.user_id))

    query = query.order_by(func.count(AuditLog.audit_id).desc())
    rows = query.all()

    columns = [
        ReportColumn(key="username", header="Username"),
        ReportColumn(key="total_actions", header="Total Actions", align="center"),
        ReportColumn(key="last_active", header="Last Active", align="center"),
    ]

    data = []
    for row in rows:
        data.append({
            "username": row.username or f"User {row.user_id}",
            "total_actions": row.total_actions,
            "last_active": _fmt_date(row.last_active),
        })

    summary = [
        ReportSummaryItem(label="Total Users", value=len(data)),
        ReportSummaryItem(label="Total Actions", value=sum(r["total_actions"] for r in data)),
    ]
    return columns, data, summary


# ==================== DISPATCHER ====================

REPORT_REGISTRY = {
    # Customer
    "Customer Report": _customer_report,
    "Customer Ledger": _customer_ledger,
    "Customer Statement": _customer_statement,
    # Loan
    "Loan Report": lambda db, req: _loan_report(db, req),
    "Active Loans": lambda db, req: _loan_report(db, req, status_filter="ACTIVE"),
    "Closed Loans": lambda db, req: _loan_report(db, req, status_filter="CLOSED"),
    "Overdue Loans": _overdue_loans,
    "Loan Statement": _loan_statement,
    # Payment
    "Payment Report": _payment_report,
    "Payment History": _payment_report,
    "Collection Summary": _collection_summary,
    "Interest Collection Report": _interest_collection_report,
    # Capital
    "Capital Report": _capital_report,
    "Capital Transaction Report": _capital_transaction_report,
    "Capital Movement Summary": _capital_movement_summary,
    # Rokad Mel
    "Daily Rokad Mel": lambda db, req: _rokad_mel_report(db, req),
    "Date Range Rokad Mel": lambda db, req: _rokad_mel_report(db, req),
    "Verified Rokad Mel Report": lambda db, req: _rokad_mel_report(db, req, verified_only=True),
    # Financial
    "Outstanding Report": _outstanding_report,
    "Interest Due Report": _interest_due_report,
    "Cash Flow Report": _cash_flow_report,
    "Collection Report": _collection_report,
    # Audit
    "Audit Log Report": _audit_log_report,
    "User Activity Report": _user_activity_report,
    # Testing
    "Mock Report": None,
}


def generate_report(db: Session, request: ReportRequest, current_user: User) -> ReportResponse:
    metadata = _build_base_metadata(request, current_user, request.report_type)
    filters = _build_date_filters(request)

    if request.report_type == "Mock Report":
        columns = [
            ReportColumn(key="id", header="ID"),
            ReportColumn(key="name", header="Name"),
            ReportColumn(key="amount", header="Amount", align="right"),
        ]
        data = [
            {"id": "1", "name": "Test 1", "amount": "₹1,000.00"},
            {"id": "2", "name": "Test 2", "amount": "₹2,000.00"}
        ]
        summary = [
            ReportSummaryItem(label="Total Amount", value="₹3,000.00", highlight=True)
        ]
        metadata.total_records = len(data)
        return ReportResponse(metadata=metadata, filters=filters, columns=columns, data=data, summary=summary)

    generator = REPORT_REGISTRY.get(request.report_type)
    if not generator:
        raise ValueError(f"Report type '{request.report_type}' is not implemented.")

    try:
        columns, data, summary = generator(db, request)
        metadata.total_records = len(data)
        return ReportResponse(metadata=metadata, filters=filters, columns=columns, data=data, summary=summary)
    except Exception as e:
        raise RuntimeError(f"Error generating '{request.report_type}': {str(e)}")
