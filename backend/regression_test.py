import urllib.request
import json
import datetime
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from app.database import DATABASE_URL
from app.models.user import User
from app.core.security import create_access_token
import sys

engine = create_engine(DATABASE_URL)
db = sessionmaker(bind=engine)()
user = db.query(User).first()
if not user:
    print("No user found in DB")
    sys.exit(1)
token = create_access_token({'user_id': user.user_id, 'username': user.username, 'role': user.role})
db.close()

def req(url, method='GET', data=None):
    headers = {'Content-Type': 'application/json', 'Authorization': f'Bearer {token}'}
    r = urllib.request.Request(url, method=method, headers=headers)
    if data:
        r.data = json.dumps(data).encode()
    try:
        res = urllib.request.urlopen(r)
        return res.status, json.loads(res.read())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read().decode('utf-8'))
    except Exception as e:
        return 500, {"detail": str(e)}

base = 'http://127.0.0.1:8000/api'
test_date = "2025-10-16"
print(f"Testing on Date: {test_date}\n")

report = []

def assert_status(expected, actual, test_name, res=None):
    if expected == actual:
        print(f"PASS: {test_name} (HTTP {actual})")
        report.append(f"PASS - {test_name}")
        return True
    else:
        detail = res.get('detail') if isinstance(res, dict) else res
        print(f"FAIL: {test_name} - Expected {expected}, got {actual}. Detail: {detail}")
        report.append(f"FAIL - {test_name} (Got HTTP {actual}: {detail})")
        return False

# 1. Capital Module
print("--- 1. Capital Module ---")
status, res = req(f"{base}/capital/add", "POST", {"amount": 5000, "remarks": "Test add", "date": test_date})
assert_status(200, status, "Capital Addition", res)

status, res = req(f"{base}/capital/withdraw", "POST", {"amount": 1000, "remarks": "Test withdraw", "date": test_date})
assert_status(200, status, "Capital Withdrawal", res)

# 1.5 Customer Module
print("\n--- 1.5 Customer Module ---")
customer_data = {
    "first_name": "Test",
    "last_name": "Customer",
    "address": "123 Test St"
}
status, res = req(f"{base}/customers", "POST", customer_data)
assert_status(200, status, "Customer Creation", res)
customer_id = res.get('data', {}).get('customer_id') if isinstance(res, dict) else None

# 2. Loan Module
print("\n--- 2. Loan Module ---")
loan_data = {
    "customer_id": customer_id,
    "principal_amount": 3000,
    "annual_interest_rate": 12,
    "duration_months": 6,
    "loan_date": test_date,
    "tentative_return_date": (datetime.datetime.strptime(test_date, "%Y-%m-%d") + datetime.timedelta(days=180)).date().isoformat(),
    "remarks": "Regression Test Loan"
}
status, res = req(f"{base}/loans", "POST", loan_data)
assert_status(200, status, "Loan Disbursement", res)
loan_id = res.get('data', {}).get('loan_id')

# 3. Payment Module
print("\n--- 3. Payment Module ---")
if loan_id:
    payment_data = {
        "loan_id": loan_id,
        "payment_date": test_date,
        "amount_paid": 500,
        "payment_mode": "CASH",
        "remarks": "Test payment"
    }
    status, res = req(f"{base}/payments", "POST", payment_data)
    assert_status(200, status, "Payment Collection", res)
else:
    print("SKIP: Payment Collection (No loan_id)")
    report.append("SKIP - Payment Collection")

# 4. Rokad Mel
print("\n--- 4. Rokad Mel ---")
status, res_rokad = req(f"{base}/rokad-mel/{test_date}", "GET")
passed = assert_status(200, status, "Get Rokad Mel Summary", res_rokad)
if passed:
    print(f"   Rokad Mel Status: {res_rokad.get('status')}")

# Get transactions for the day
status, res_tx = req(f"{base}/rokad-mel/{test_date}/transactions", "GET")
passed = assert_status(200, status, "Get Rokad Mel Transactions", res_tx)
if passed:
    actual_len = len(res_tx)
    if actual_len > 0:
        print(f"PASS: Rokad Mel Transactions List contains {actual_len} items (as expected)")
        report.append("PASS - Rokad Mel Transactions Returned Successfully")
    else:
        print(f"FAIL: Rokad Mel Transactions count mismatch. Expected >0, got {actual_len} items")
        report.append("FAIL - Rokad Mel Transactions Count Mismatch")
        
status, res = req(f"{base}/rokad-mel/generate", "POST", {"business_date": test_date})
assert_status(200, status, "Idempotency - Call generate on existing DRAFT", res)

# 5. Dashboard
print("\n--- 5. Dashboard ---")
status, res = req(f"{base}/dashboard/stats", "GET")
assert_status(200, status, "Dashboard Stats", res)

status, res = req(f"{base}/dashboard/alerts", "GET")
assert_status(200, status, "Dashboard Alerts", res)

status, res = req(f"{base}/dashboard/recent-activity", "GET")
assert_status(200, status, "Dashboard Recent Activity", res)

# 6. Verified Day Restrictions
print("\n--- 6. Verified Day Restrictions ---")
status, res = req(f"{base}/rokad-mel/{test_date}/verify", "PATCH")
assert_status(200, status, "Verify Rokad Mel", res)

# Attempt actions on verified day
status, res = req(f"{base}/capital/add", "POST", {"amount": 500, "remarks": "Should fail", "date": test_date})
assert_status(400, status, "Verified Day - Block Capital Add", res)

status, res = req(f"{base}/loans", "POST", loan_data)
assert_status(400, status, "Verified Day - Block Loan", res)

if loan_id:
    status, res = req(f"{base}/payments", "POST", payment_data)
    assert_status(400, status, "Verified Day - Block Payment", res)

print("\n--- Final Report ---")
for r in report:
    print(r)
