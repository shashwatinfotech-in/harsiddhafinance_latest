from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import Optional, List
from datetime import datetime, timezone
from decimal import Decimal
from app.dependencies import get_db
from app.services.auth_service import get_current_user
from app.models.customer import Customer, CustomerComment
from app.models.loan import Loan
from app.models.capital import CapitalTransaction
from app.models.payment import Payment
from app.services import loan_service, capital_service
from app.utils.date_validators import validate_date_range

router = APIRouter(
    prefix="/api/dashboard",
    tags=["Dashboard"],
    responses={404: {"description": "Not found"}},
)

def parse_date(date_str: Optional[str]) -> Optional[datetime]:
    if not date_str:
        return None
    try:
        dt = datetime.fromisoformat(date_str.replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt
    except ValueError:
        try:
            dt = datetime.strptime(date_str, "%Y-%m-%d")
            return dt.replace(tzinfo=timezone.utc)
        except ValueError:
            return None

def normalize_date(value):
    if isinstance(value, datetime):
        return value.date()
    return value

@router.get("/stats", response_model=dict)
def get_dashboard_stats(
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    start_date_parsed = parse_date(start_date)
    end_date_parsed = parse_date(end_date)

    start_dt = normalize_date(start_date_parsed)
    end_dt = normalize_date(end_date_parsed)

    from app.services.kpi_service import get_global_kpi
    kpi = get_global_kpi(db, start_dt, end_dt)

    return {
        "success": True,
        "message": "Dashboard stats retrieved successfully",
        "data": {
            "capital_deployed": float(kpi["capital_deployed"]),
            "available_capital": float(kpi["available_capital"]),
            "total_outstanding": float(kpi["total_outstanding"]),
            "interest_till_today": float(kpi["interest_till_today"]),
            "todays_interest": float(kpi["todays_interest"]),
            "active_loans": kpi["active_loans"],
            "total_customers": kpi["total_customers"],
            "todays_collection": float(kpi["todays_collection"]),
            "loans_given_today": kpi["loans_given_today"],
            "payments_collected_today": kpi["payments_collected_today"],
            "capital_added_today": float(kpi["capital_added_today"])
        }
    }

@router.get("/alerts", response_model=dict)
def get_dashboard_alerts(
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    start_date_parsed = parse_date(start_date)
    end_date_parsed = parse_date(end_date)

    loans, _ = loan_service.get_loans(db, skip=0, limit=10000)

    # 1. Loans Due Today (filtered by FY date range if provided; defaults to today's date range)
    today_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    today_end = today_start.replace(hour=23, minute=59, second=59, microsecond=999999)
    
    due_start = start_date_parsed if start_date_parsed else today_start
    due_end = end_date_parsed if end_date_parsed else today_end

    if isinstance(due_start, datetime):
        due_start = due_start.date()
    if isinstance(due_end, datetime):
        due_end = due_end.date()

    loans_due = []
    for loan in loans:
        if loan.status in ("ACTIVE", "OVERDUE"):
            loan_return_date = loan.tentative_return_date
            if isinstance(loan_return_date, datetime):
                loan_return_date = loan_return_date.date()
                
            if due_start <= loan_return_date <= due_end:
                loans_due.append({
                    "loan_id": loan.loan_id,
                    "loan_number": loan.loan_number,
                    "first_name": loan.first_name,
                    "last_name": loan.last_name,
                    "full_name": loan.full_name,
                    "due_amount": float(loan.outstanding)
                })

    # 2. Overdue Loans (Always overall, ignores FY dates)
    overdue_loans = []
    now_dt = datetime.now(timezone.utc).date()
    for loan in loans:
        if loan.status == "OVERDUE":
            loan_return_date = loan.tentative_return_date
            if isinstance(loan_return_date, datetime):
                loan_return_date = loan_return_date.date()
                
            delta = now_dt - loan_return_date
            days_overdue = max(0, delta.days)
            overdue_loans.append({
                "loan_id": loan.loan_id,
                "loan_number": loan.loan_number,
                "first_name": loan.first_name,
                "last_name": loan.last_name,
                "full_name": loan.full_name,
                "days_overdue": days_overdue,
                "total_due": float(loan.outstanding)
            })

    # 3. High Outstanding Customers (Always overall, ignores FY dates)
    customer_outstandings = {}
    for loan in loans:
        if loan.status in ("ACTIVE", "OVERDUE"):
            cust_id = loan.customer_id
            customer_outstandings[cust_id] = {
                "customer_id": cust_id,
                "first_name": loan.first_name,
                "last_name": loan.last_name,
                "full_name": loan.full_name,
                "total_outstanding": customer_outstandings.get(cust_id, {}).get("total_outstanding", Decimal('0.00')) + loan.outstanding
            }
    high_outstanding = sorted(customer_outstandings.values(), key=lambda x: x["total_outstanding"], reverse=True)[:5]
    high_outstanding_formatted = [{
        "customer_id": c["customer_id"],
        "first_name": c["first_name"],
        "last_name": c["last_name"],
        "full_name": c["full_name"],
        "total_outstanding": float(c["total_outstanding"])
    } for c in high_outstanding]

    # 4. Recent Comments
    comments_query = db.query(CustomerComment, Customer.first_name, Customer.last_name).\
        join(Customer, CustomerComment.customer_id == Customer.customer_id).\
        order_by(CustomerComment.created_at.desc()).limit(5).all()
    recent_comments = [{
        "customer_id": c.customer_id,
        "first_name": first_name,
        "last_name": last_name,
        "full_name": f"{first_name} {last_name}".strip(),
        "comment": c.comment_text,
        "date": c.created_at.isoformat()
    } for c, first_name, last_name in comments_query]

    return {
        "success": True,
        "message": "Dashboard alerts retrieved successfully",
        "data": {
            "loans_due_today": loans_due,
            "overdue_loans": overdue_loans,
            "high_outstanding_customers": high_outstanding_formatted,
            "recent_comments": recent_comments
        }
    }

@router.get("/recent-activity", response_model=dict)
def get_recent_activity(
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    start_date_parsed = parse_date(start_date)
    end_date_parsed = parse_date(end_date)

    loans, _ = loan_service.get_loans(db, skip=0, limit=10000)

    # Recent Loans filtered by date range
    start_dt = normalize_date(start_date_parsed)
    end_dt = normalize_date(end_date_parsed)

    filtered_loans = []
    for loan in loans:
        loan_dt = normalize_date(loan.loan_date)
        in_range = True
        if start_dt and loan_dt < start_dt:
            in_range = False
        if end_dt and loan_dt > end_dt:
            in_range = False
        if in_range:
            filtered_loans.append(loan)
            
    filtered_loans_sorted = sorted(filtered_loans, key=lambda x: x.created_at, reverse=True)[:5]
    recent_loans = [{
        "loan_id": l.loan_id,
        "loan_number": l.loan_number,
        "first_name": l.first_name,
        "last_name": l.last_name,
        "full_name": l.full_name,
        "principal_amount": float(l.principal_amount),
        "loan_date": l.loan_date.isoformat(),
        "status": l.status
    } for l in filtered_loans_sorted]

    # Recent Customers filtered by date range
    cust_query = db.query(Customer)
    if start_date_parsed:
        cust_query = cust_query.filter(Customer.created_at >= start_date_parsed)
    if end_date_parsed:
        cust_query = cust_query.filter(Customer.created_at <= end_date_parsed)
    cust_results = cust_query.order_by(Customer.created_at.desc()).limit(5).all()
    recent_customers = [{
        "customer_id": c.customer_id,
        "customer_code": c.customer_code,
        "first_name": c.first_name,
        "last_name": c.last_name,
        "full_name": f"{c.first_name} {c.last_name}".strip(),
        "created_at": c.created_at.isoformat()
    } for c in cust_results]

    # Recent Payments filtered by date range
    pay_query = db.query(Payment, Loan.loan_number, Customer.first_name, Customer.last_name)\
        .join(Loan, Payment.loan_id == Loan.loan_id)\
        .join(Customer, Loan.customer_id == Customer.customer_id)
    if start_date_parsed:
        pay_query = pay_query.filter(Payment.payment_date >= start_date_parsed)
    if end_date_parsed:
        pay_query = pay_query.filter(Payment.payment_date <= end_date_parsed)
    pay_results = pay_query.order_by(Payment.created_at.desc()).limit(5).all()

    recent_payments = [{
        "payment_id": p.Payment.payment_id,
        "payment_number": p.Payment.payment_number,
        "loan_number": p.loan_number,
        "first_name": p.first_name,
        "last_name": p.last_name,
        "full_name": f"{p.first_name} {p.last_name}".strip(),
        "amount_paid": float(p.Payment.amount_paid),
        "payment_date": p.Payment.payment_date.isoformat()
    } for p in pay_results]

    return {
        "success": True,
        "message": "Recent activity retrieved successfully",
        "data": {
            "recent_loans": recent_loans,
            "recent_payments": recent_payments,
            "recent_customers": recent_customers
        }
    }
