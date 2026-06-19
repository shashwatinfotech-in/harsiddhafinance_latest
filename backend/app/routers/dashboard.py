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
from app.services import loan_service, capital_service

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

@router.get("/stats", response_model=dict)
def get_dashboard_stats(
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    start_date_parsed = parse_date(start_date)
    end_date_parsed = parse_date(end_date)

    # 1. Overall Live Stats (Ignore FY filter)
    cap = capital_service.get_capital(db)
    capital_deployed = cap["capital_deployed"]
    available_capital = cap["available_capital"]
    total_capital = cap["total_capital"]

    # We fetch all loans to dynamically calculate active outstanding and active loans count
    loans, _ = loan_service.get_loans(db, skip=0, limit=10000)
    
    active_loans = 0
    total_outstanding = Decimal('0.00')
    interest_till_today = Decimal('0.00')
    todays_interest = Decimal('0.00')
    
    for loan in loans:
        if loan.status in ("ACTIVE", "OVERDUE"):
            active_loans += 1
            total_outstanding += loan.outstanding
            interest_till_today += loan.interest_till_today
            todays_interest += loan.daily_interest

    # 2. Activity-based Stats (Apply FY filter)
    # Total Customers created in range
    cust_query = db.query(Customer)
    if start_date_parsed:
        cust_query = cust_query.filter(Customer.created_at >= start_date_parsed)
    if end_date_parsed:
        cust_query = cust_query.filter(Customer.created_at <= end_date_parsed)
    total_customers = cust_query.count()

    # Loans given in range
    loans_given_in_range = 0
    for loan in loans:
        loan_dt = loan.loan_date
        in_range = True
        if start_date_parsed and loan_dt < start_date_parsed:
            in_range = False
        if end_date_parsed and loan_dt > end_date_parsed:
            in_range = False
        if in_range:
            loans_given_in_range += 1

    # Capital added in range
    cap_query = db.query(func.sum(CapitalTransaction.amount)).\
        filter(CapitalTransaction.transaction_type == "CAPITAL_ADD")
    if start_date_parsed:
        cap_query = cap_query.filter(CapitalTransaction.created_at >= start_date_parsed)
    if end_date_parsed:
        cap_query = cap_query.filter(CapitalTransaction.created_at <= end_date_parsed)
    capital_added_in_range = cap_query.scalar() or Decimal('0.00')

    return {
        "success": True,
        "message": "Dashboard stats retrieved successfully",
        "data": {
            "capital_deployed": float(capital_deployed),
            "available_capital": float(available_capital),
            "total_outstanding": float(total_outstanding),
            "interest_till_today": float(interest_till_today),
            "todays_interest": float(todays_interest),
            "active_loans": active_loans,
            "total_customers": total_customers,
            "todays_collection": 0.00,
            "loans_given_today": loans_given_in_range,
            "payments_collected_today": 0,
            "capital_added_today": float(capital_added_in_range)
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

    loans_due = []
    for loan in loans:
        if loan.status in ("ACTIVE", "OVERDUE"):
            if due_start <= loan.tentative_return_date <= due_end:
                loans_due.append({
                    "loan_id": loan.loan_id,
                    "loan_number": loan.loan_number,
                    "customer_name": loan.customer_name,
                    "due_amount": float(loan.outstanding)
                })

    # 2. Overdue Loans (Always overall, ignores FY dates)
    overdue_loans = []
    for loan in loans:
        if loan.status == "OVERDUE":
            now_dt = datetime.now(timezone.utc)
            delta = now_dt - loan.tentative_return_date
            days_overdue = max(0, delta.days)
            overdue_loans.append({
                "loan_id": loan.loan_id,
                "loan_number": loan.loan_number,
                "customer_name": loan.customer_name,
                "days_overdue": days_overdue,
                "total_due": float(loan.outstanding)
            })

    # 3. High Outstanding Customers (Always overall, ignores FY dates)
    customer_outstandings = {}
    for loan in loans:
        if loan.status in ("ACTIVE", "OVERDUE"):
            cust_id = loan.customer_id
            cust_name = loan.customer_name
            customer_outstandings[cust_id] = {
                "customer_id": cust_id,
                "customer_name": cust_name,
                "total_outstanding": customer_outstandings.get(cust_id, {}).get("total_outstanding", Decimal('0.00')) + loan.outstanding
            }
    high_outstanding = sorted(customer_outstandings.values(), key=lambda x: x["total_outstanding"], reverse=True)[:5]
    high_outstanding_formatted = [{
        "customer_id": c["customer_id"],
        "customer_name": c["customer_name"],
        "total_outstanding": float(c["total_outstanding"])
    } for c in high_outstanding]

    # 4. Recent Comments
    comments_query = db.query(CustomerComment, Customer.customer_name).\
        join(Customer, CustomerComment.customer_id == Customer.customer_id).\
        order_by(CustomerComment.created_at.desc()).limit(5).all()
    recent_comments = [{
        "customer_id": c.customer_id,
        "customer_name": name,
        "comment": c.comment_text,
        "date": c.created_at.isoformat()
    } for c, name in comments_query]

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
    filtered_loans = []
    for loan in loans:
        loan_dt = loan.loan_date
        in_range = True
        if start_date_parsed and loan_dt < start_date_parsed:
            in_range = False
        if end_date_parsed and loan_dt > end_date_parsed:
            in_range = False
        if in_range:
            filtered_loans.append(loan)
            
    filtered_loans_sorted = sorted(filtered_loans, key=lambda x: x.created_at, reverse=True)[:5]
    recent_loans = [{
        "loan_id": l.loan_id,
        "loan_number": l.loan_number,
        "customer_name": l.customer_name,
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
        "customer_name": c.customer_name,
        "mobile": c.mobile,
        "created_at": c.created_at.isoformat()
    } for c in cust_results]

    return {
        "success": True,
        "message": "Recent activity retrieved successfully",
        "data": {
            "recent_loans": recent_loans,
            "recent_payments": [],
            "recent_customers": recent_customers
        }
    }
