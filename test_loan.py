import requests

url = "https://harsiddha-backend.onrender.com/api/loans"
payload = {
    "customer_id": 1,
    "principal_amount": 10000000,
    "annual_interest_rate": 15,
    "duration_months": 12,
    "loan_date": "2026-06-19T00:00:00.000Z",
    "tentative_return_date": "2027-06-19T00:00:00.000Z"
}

res = requests.post(url, json=payload)
print(res.status_code, res.text)
