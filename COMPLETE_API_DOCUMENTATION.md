# Harsiddha Finance - Complete API Documentation

This document outlines the REST APIs exposed by the FastAPI backend for the Harsiddha Finance system.

## Table of Contents
1. [Authentication APIs](#1-authentication-apis)
2. [Customers APIs](#2-customers-apis)
3. [Loans APIs](#3-loans-apis)
4. [Capital Management APIs](#4-capital-management-apis)
5. [Dashboard APIs](#5-dashboard-apis)
6. [Settings APIs](#6-settings-apis)
7. [Users APIs](#7-users-apis)
8. [Pending APIs (Not Yet Implemented)](#8-pending-apis)
9. [Database Tables Mapping](#9-database-tables-mapping)

---

## 1. Authentication APIs

### Login User
- **Route:** `/api/auth/login`
- **Method:** `POST`
- **Purpose:** Authenticate a user and issue a JWT token.
- **Authentication Required:** No
- **Request Body (OAuth2 Password Request Form):**
  ```json
  {
    "username": "admin",
    "password": "password"
  }
  ```
- **Response Example:**
  ```json
  {
    "access_token": "eyJhbGciOiJIUzI1NiIs...",
    "token_type": "bearer",
    "user": {
      "id": 1,
      "username": "admin",
      "full_name": "System Admin",
      "role": "ADMIN"
    }
  }
  ```

### Get Current User (Me)
- **Route:** `/api/auth/me`
- **Method:** `GET`
- **Purpose:** Verify JWT token and retrieve the current user's profile.
- **Authentication Required:** Yes (Bearer Token)
- **Response Example:**
  ```json
  {
    "id": 1,
    "username": "admin",
    "full_name": "System Admin",
    "role": "ADMIN"
  }
  ```

---

## 2. Customers APIs

### List Customers
- **Route:** `/api/customers/`
- **Method:** `GET`
- **Purpose:** Retrieve paginated list of customers, optionally filtered by search term and Financial Year.
- **Authentication Required:** Yes
- **Query Parameters:**
  - `skip` (int, default=0): Offset for pagination.
  - `limit` (int, default=100): Limit per page.
  - `search` (string, optional): Search by code, name, or mobile.
  - `start_date` (string, optional): Filter by created_at >= start_date.
  - `end_date` (string, optional): Filter by created_at <= end_date.
- **Response Example:**
  ```json
  {
    "total": 45,
    "customers": [
      {
        "customer_id": 1,
        "customer_code": "HF-0001",
        "customer_name": "Rahul Patel",
        "mobile_number": "9876543210",
        "status": "ACTIVE",
        "created_at": "2025-06-18T10:00:00",
        "total_loans": 2,
        "total_outstanding": 150000.00
      }
    ]
  }
  ```

### Create Customer
- **Route:** `/api/customers/`
- **Method:** `POST`
- **Purpose:** Register a new customer. Customer code is auto-generated.
- **Authentication Required:** Yes
- **Request Body:**
  ```json
  {
    "customer_name": "Rahul Patel",
    "mobile_number": "9876543210",
    "address": "Ahmedabad, Gujarat",
    "guarantor_name": "Suresh Patel",
    "guarantor_mobile": "9876543211",
    "remarks": "Verified"
  }
  ```
- **Response:** Customer object with generated `customer_id` and `customer_code`.

### Get Customer Profile
- **Route:** `/api/customers/{customer_id}`
- **Method:** `GET`
- **Purpose:** Fetch full customer details including active loans, history, and calculated outstanding balance.
- **Authentication Required:** Yes

---

## 3. Loans APIs

### List Loans
- **Route:** `/api/loans/`
- **Method:** `GET`
- **Purpose:** Retrieve loans, optionally filtered by FY. Computes dynamic interest based on `days_running`.
- **Authentication Required:** Yes
- **Query Parameters:**
  - `skip`, `limit`, `search`, `start_date`, `end_date`
- **Response Example:**
  ```json
  {
    "total": 12,
    "loans": [
      {
        "loan_id": 1,
        "loan_number": "LN-001",
        "customer_name": "Rahul Patel",
        "principal_amount": 50000,
        "annual_interest_rate": 15.0,
        "interest_till_today": 250.0,
        "total_outstanding": 50250.0,
        "status": "ACTIVE"
      }
    ]
  }
  ```

### Create Loan
- **Route:** `/api/loans/`
- **Method:** `POST`
- **Purpose:** Disburse a new loan. Reduces available capital and increases capital deployed.
- **Authentication Required:** Yes
- **Request Body:**
  ```json
  {
    "customer_id": 1,
    "principal_amount": 50000,
    "annual_interest_rate": 15.0,
    "loan_date": "2025-06-18"
  }
  ```
- **Error Responses:**
  - `400 Bad Request`: "Insufficient Capital Available" if `principal_amount` > `available_capital`.

---

## 4. Capital Management APIs

### Get Capital Stats
- **Route:** `/api/capital/stats`
- **Method:** `GET`
- **Purpose:** Retrieve the global current capital position. Ignores FY filtering.
- **Authentication Required:** Yes
- **Response Example:**
  ```json
  {
    "total_capital": 1000000.0,
    "available_capital": 200000.0,
    "capital_deployed": 800000.0,
    "total_transactions": 24
  }
  ```

### Add/Withdraw Capital
- **Route:** `/api/capital/add` | `/api/capital/withdraw`
- **Method:** `POST`
- **Purpose:** Inject or extract working capital. Updates `capital_master` and logs to `capital_transactions`.
- **Request Body:**
  ```json
  {
    "amount": 500000.0,
    "description": "Owner Equity Injection"
  }
  ```

### List Capital Transactions
- **Route:** `/api/capital/transactions`
- **Method:** `GET`
- **Purpose:** View history of ADD/WITHDRAW/LOAN_DISBURSED events. Can be filtered by FY.

---

## 5. Dashboard APIs

### Get Dashboard Stats
- **Route:** `/api/dashboard/stats`
- **Method:** `GET`
- **Purpose:** Aggregate system health metrics. Calculates dynamic daily interest sums.
- **Query Parameters:** `start_date`, `end_date` (Applies to Loans & Customers, but ignores Capital).
- **Response Example:**
  ```json
  {
    "total_active_loans": 45,
    "total_outstanding": 1250000.0,
    "interest_till_yesterday": 12000.50,
    "todays_interest": 450.0,
    "available_capital": 200000.0
  }
  ```

### Get Recent Activities
- **Route:** `/api/dashboard/recent-activities`
- **Method:** `GET`
- **Purpose:** Combined feed of recent loans created, customers added, and capital changes.

---

## 6. Settings APIs

### List Settings
- **Route:** `/api/settings/`
- **Method:** `GET`
- **Purpose:** Retrieve all system configuration keys (e.g., Default Interest Rate).
- **Response Example:**
  ```json
  {
    "DEFAULT_INTEREST_RATE": "15",
    "COMPANY_NAME": "Harsiddha Finance"
  }
  ```

### Update Settings
- **Route:** `/api/settings/`
- **Method:** `PUT`
- **Purpose:** Update multiple settings in bulk.
- **Request Body:**
  ```json
  [
    {"setting_key": "DEFAULT_INTEREST_RATE", "setting_value": "18"},
    {"setting_key": "LANGUAGE", "setting_value": "GU"}
  ]
  ```

---

## 7. Users APIs

### List Users
- **Route:** `/api/users/`
- **Method:** `GET`
- **Purpose:** Get all admin/staff users.

### Create User
- **Route:** `/api/users/`
- **Method:** `POST`
- **Purpose:** Create a new authenticated operator.

---

## 8. Pending APIs (Not Yet Implemented)

- **Payments APIs:** `/api/payments/` - Required for recording customer loan repayments.
- **Rokad Mel APIs:** `/api/rokad-mel/` - Daily cash reconciliation ledger.
- **Reports APIs:** `/api/reports/generate` - PDF/Excel generation endpoint.
- **Audit Logs APIs:** `/api/audit-logs/` - Immutable system action logs.
- **Notifications APIs:** `/api/notifications/` - Reminders for overdue loans.

---

## 9. Database Tables Mapping

### Table Relationships
- `users` (1) ── (M) `customers` (Created By)
- `customers` (1) ── (M) `loans`
- `loans` (1) ── (M) `payments` (Pending implementation)
- `capital_master` (1 Row Singleton)
- `capital_transactions` (Independent Audit Log)
- `settings` (Independent Config K/V Store)

### Schema Definitions

**users**
- `id` (PK)
- `username` (Unique)
- `hashed_password`
- `full_name`
- `role` (ADMIN, STAFF)

**customers**
- `customer_id` (PK)
- `customer_code` (Unique, e.g. HF-001)
- `customer_name`
- `mobile_number`
- `status` (ACTIVE, INACTIVE)

**loans**
- `loan_id` (PK)
- `customer_id` (FK -> customers)
- `loan_number` (Unique)
- `principal_amount`
- `annual_interest_rate`
- `loan_date`
- `status` (ACTIVE, OVERDUE, CLOSED)

**capital_master**
- `id` (PK, usually ID=1)
- `total_capital`
- `available_capital`
- `capital_deployed`
- `updated_at`

**capital_transactions**
- `transaction_id` (PK)
- `transaction_type` (ADD, WITHDRAW, LOAN_DISBURSEMENT, LOAN_REPAYMENT)
- `amount`
- `description`
- `created_at`

**settings**
- `setting_id` (PK)
- `setting_key` (Unique)
- `setting_value`
- `updated_at`

**payments** (Pending)
- `payment_id` (PK)
- `loan_id` (FK -> loans)
- `amount`
- `payment_date`
- `payment_type` (PRINCIPAL, INTEREST, BOTH)

**rokad_mel** (Pending)
- `id` (PK)
- `date`
- `opening_balance`
- `cash_in`
- `cash_out`
- `closing_balance`
