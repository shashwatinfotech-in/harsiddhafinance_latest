import requests
import json

base_url = "http://127.0.0.1:8000/api"

# Login
login_res = requests.post(f"{base_url}/auth/login", json={
    "username": "admin",
    "password": "adminpassword"
})

print("Login status:", login_res.status_code)
if login_res.status_code == 200:
    token = login_res.json()["data"]["access_token"]
    print("Login successful. Token obtained.")
    
    # Hit Audit Logs
    headers = {"Authorization": f"Bearer {token}"}
    audit_res = requests.get(f"{base_url}/audit-logs?skip=0&limit=20", headers=headers)
    print("Audit Logs status:", audit_res.status_code)
    try:
        data = audit_res.json()
        print("Response Keys:", data.keys())
        if "detail" in data:
            print("Error Detail:", data["detail"])
        elif "logs" in data:
            print("Total logs:", data["total"])
            if len(data["logs"]) > 0:
                print("First log keys:", data["logs"][0].keys())
    except Exception as e:
        print("Failed to parse JSON:", e)
        print("Raw text:", audit_res.text)
else:
    print("Login failed:", login_res.text)
