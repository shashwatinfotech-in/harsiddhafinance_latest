from decimal import Decimal
from datetime import datetime, timezone
from app.models.loan import Loan

def calculate_daily_interest(current_principal: Decimal, annual_interest_rate: Decimal) -> Decimal:
    """
    Calculates the daily interest for a loan.
    Formula: current_principal * (annual_interest_rate / 100) / 365
    """
    if current_principal <= 0 or annual_interest_rate <= 0:
        return Decimal('0.00')
    
    daily = current_principal * (annual_interest_rate / Decimal('100.00')) / Decimal('365.00')
    return daily

def calculate_days_running(loan_date: datetime, current_date: datetime = None) -> int:
    """
    Calculates how many days the loan has been running.
    """
    import datetime as dt
    if not current_date:
        current_date = datetime.now(timezone.utc)
    
    if isinstance(loan_date, dt.date) and not isinstance(loan_date, datetime):
        loan_date = datetime.combine(loan_date, dt.time.min).replace(tzinfo=timezone.utc)
    elif loan_date.tzinfo is None:
        loan_date = loan_date.replace(tzinfo=timezone.utc)
        
    if isinstance(current_date, dt.date) and not isinstance(current_date, datetime):
        current_date = datetime.combine(current_date, dt.time.min).replace(tzinfo=timezone.utc)
    elif current_date.tzinfo is None:
        current_date = current_date.replace(tzinfo=timezone.utc)
        
    delta = current_date - loan_date
    return max(0, delta.days)

def calculate_interest_till_today(daily_interest: Decimal, days_running: int) -> Decimal:
    """
    Calculates total interest accumulated until today.
    Formula: daily_interest * days_running
    """
    return daily_interest * Decimal(days_running)

def calculate_outstanding(current_principal: Decimal, interest_till_today: Decimal) -> Decimal:
    """
    Calculates the total outstanding amount.
    Formula: current_principal + interest_till_today
    """
    return current_principal + interest_till_today

def calculate_status(current_principal: Decimal, interest_till_today: Decimal, tentative_return_date: datetime, current_date: datetime = None) -> str:
    """
    Determines the current status of the loan.
    - CLOSED: principal <= 0 and interest <= 0
    - OVERDUE: current date > tentative_return_date and principal > 0
    - ACTIVE: otherwise
    """
    import datetime as dt
    if not current_date:
        current_date = datetime.now(timezone.utc)
        
    if isinstance(tentative_return_date, dt.date) and not isinstance(tentative_return_date, datetime):
        tentative_return_date = datetime.combine(tentative_return_date, dt.time.min).replace(tzinfo=timezone.utc)
    elif tentative_return_date.tzinfo is None:
        tentative_return_date = tentative_return_date.replace(tzinfo=timezone.utc)
        
    if isinstance(current_date, dt.date) and not isinstance(current_date, datetime):
        current_date = datetime.combine(current_date, dt.time.min).replace(tzinfo=timezone.utc)
    elif current_date.tzinfo is None:
        current_date = current_date.replace(tzinfo=timezone.utc)

    if current_principal <= 0 and interest_till_today <= 0:
        return "CLOSED"
    
    if current_date > tentative_return_date and current_principal > 0:
        return "OVERDUE"
        
    return "ACTIVE"
