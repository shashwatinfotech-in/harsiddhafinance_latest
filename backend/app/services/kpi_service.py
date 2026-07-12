from sqlalchemy.orm import Session
from sqlalchemy import func
from datetime import datetime, timezone, date
from decimal import Decimal
from typing import Optional, Dict, Any

from app.models.loan import Loan
from app.models.payment import Payment
from app.models.customer import Customer
from app.models.capital import CapitalMaster
from app.services import loan_calculation_service

def _compute_loan_dynamic_metrics(loan: Loan, current_date: datetime) -> Dict[str, Any]:
    """Helper to consistently calculate dynamic loan metrics."""
    daily_interest = loan_calculation_service.calculate_daily_interest(
        loan.current_principal_amount,
        loan.annual_interest_rate
    )
    
    anchor_date = loan.last_payment_date if loan.last_payment_date else loan.loan_date
    days_running = loan_calculation_service.calculate_days_running(
        anchor_date,
        current_date
    )
    
    dynamic_interest = loan_calculation_service.calculate_interest_till_today(
        daily_interest,
        days_running
    )
    
    interest_till_today = (loan.total_interest_accrued or Decimal('0.00')) + dynamic_interest
    
    outstanding = loan_calculation_service.calculate_outstanding(
        loan.current_principal_amount,
        interest_till_today
    )
    
    status = loan_calculation_service.calculate_status(
        loan.current_principal_amount,
        interest_till_today,
        loan.tentative_return_date,
        current_date
    )
    
    return {
        "daily_interest": daily_interest,
        "days_running": days_running,
        "dynamic_interest": dynamic_interest,
        "interest_till_today": interest_till_today,
        "outstanding": outstanding,
        "status": status
    }

def get_capital_kpi(db: Session) -> Dict[str, Any]:
    """
    Returns official Capital KPIs.
    Total Capital and Available Capital are strictly read from CapitalMaster.
    Capital Deployed is computed from Loans.
    Collections Received is computed from Payments.
    """
    capital = db.query(CapitalMaster).first()
    if not capital:
        total_capital = Decimal('0.00')
        available_capital = Decimal('0.00')
    else:
        total_capital = capital.total_capital
        available_capital = capital.available_capital
        
    # Capital Deployed = Sum of current_principal_amount for ACTIVE/OVERDUE loans
    deployed_capital = db.query(func.sum(Loan.current_principal_amount)).\
        filter(Loan.status.in_(["ACTIVE", "OVERDUE"])).scalar() or Decimal('0.00')
        
    # Collections Received = Sum of amount_paid across all payments
    collections_received = db.query(func.sum(Payment.amount_paid)).scalar() or Decimal('0.00')
    
    return {
        "total_capital": total_capital,
        "available_capital": available_capital,
        "capital_deployed": deployed_capital,
        "collections_received": collections_received
    }

def get_customer_kpi(db: Session, customer_id: int) -> Dict[str, Any]:
    """
    Returns official KPIs for a specific customer.
    Iterates through the customer's loans to calculate dynamic metrics.
    """
    loans = db.query(Loan).filter(Loan.customer_id == customer_id).all()
    
    total_loans = len(loans)
    active_loans = 0
    closed_loans = 0
    total_outstanding = Decimal('0.00')
    interest_till_today = Decimal('0.00')
    
    current_date = datetime.now(timezone.utc)
    
    for loan in loans:
        metrics = _compute_loan_dynamic_metrics(loan, current_date)
        if metrics["status"] in ("ACTIVE", "OVERDUE"):
            active_loans += 1
            total_outstanding += metrics["outstanding"]
            interest_till_today += metrics["interest_till_today"]
        elif metrics["status"] == "CLOSED":
            closed_loans += 1
            
    return {
        "total_loans": total_loans,
        "active_loans": active_loans,
        "closed_loans": closed_loans,
        "total_outstanding": total_outstanding,
        "interest_till_today": interest_till_today
    }

def get_global_kpi(db: Session, start_date: Optional[date] = None, end_date: Optional[date] = None) -> Dict[str, Any]:
    """
    Returns official Global/Dashboard KPIs.
    Computes system-wide totals.
    """
    current_date = datetime.now(timezone.utc)
    today = current_date.date()
    
    # 1. Total Customers
    cust_query = db.query(Customer)
    if start_date:
        cust_query = cust_query.filter(func.date(Customer.created_at) >= start_date)
    if end_date:
        cust_query = cust_query.filter(func.date(Customer.created_at) <= end_date)
    total_customers = cust_query.count()
    
    # 2. Dynamic Loan Metrics (All system loans)
    loans = db.query(Loan).all()
    active_loans = 0
    total_outstanding = Decimal('0.00')
    interest_till_today = Decimal('0.00')
    todays_interest = Decimal('0.00')
    loans_given_today = 0
    
    for loan in loans:
        metrics = _compute_loan_dynamic_metrics(loan, current_date)
        if metrics["status"] in ("ACTIVE", "OVERDUE"):
            active_loans += 1
            total_outstanding += metrics["outstanding"]
            interest_till_today += metrics["interest_till_today"]
            todays_interest += metrics["daily_interest"]
            
        loan_dt = loan.loan_date.date() if isinstance(loan.loan_date, datetime) else loan.loan_date
        
        in_range = True
        if start_date and loan_dt < start_date:
            in_range = False
        if end_date and loan_dt > end_date:
            in_range = False
            
        if in_range:
            loans_given_today += 1

    # 3. Capital KPIs
    capital_kpis = get_capital_kpi(db)
    
    # 4. Payments/Capital filtering by range
    from app.models.capital import CapitalTransaction
    
    cap_add_query = db.query(func.sum(CapitalTransaction.amount)).filter(CapitalTransaction.transaction_type == "CAPITAL_ADD")
    if start_date:
        cap_add_query = cap_add_query.filter(func.date(CapitalTransaction.created_at) >= start_date)
    if end_date:
        cap_add_query = cap_add_query.filter(func.date(CapitalTransaction.created_at) <= end_date)
    capital_added_in_range = cap_add_query.scalar() or Decimal('0.00')
    
    pay_query = db.query(func.sum(Payment.amount_paid), func.count(Payment.payment_id))
    if start_date:
        pay_query = pay_query.filter(func.date(Payment.payment_date) >= start_date)
    if end_date:
        pay_query = pay_query.filter(func.date(Payment.payment_date) <= end_date)
    pay_res = pay_query.first()
    payments_collected_amount_in_range = pay_res[0] or Decimal('0.00')
    payments_collected_count_in_range = pay_res[1] or 0

    return {
        "total_customers": total_customers,
        "active_loans": active_loans,
        "total_outstanding": total_outstanding,
        "interest_till_today": interest_till_today,
        "todays_interest": todays_interest,
        "loans_given_today": loans_given_today,
        "capital_deployed": capital_kpis["capital_deployed"],
        "available_capital": capital_kpis["available_capital"],
        "total_capital": capital_kpis["total_capital"],
        "capital_added_today": capital_added_in_range,
        "todays_collection": payments_collected_amount_in_range,
        "payments_collected_today": payments_collected_count_in_range
    }
