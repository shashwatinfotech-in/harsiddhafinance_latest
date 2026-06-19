// ===== Dashboard Contracts =====

export interface DashboardStatsResponse {
  capital_deployed: number;
  available_capital: number;
  total_outstanding: number;
  interest_till_today: number;
  todays_interest: number;
  active_loans: number;
  total_customers: number;
  todays_collection: number;
  loans_given_today: number;
  payments_collected_today: number;
  capital_added_today: number;
}

// Charts removed as per requirement

export interface DashboardAlertsResponse {
  loans_due_today: { loan_id: number; loan_number: string; customer_name: string; due_amount: number; }[];
  overdue_loans: { loan_id: number; loan_number: string; customer_name: string; days_overdue: number; total_due: number; }[];
  high_outstanding_customers: { customer_id: number; customer_name: string; total_outstanding: number; }[];
  recent_comments: { customer_id: number; customer_name: string; comment: string; date: string; }[];
}

export interface RecentLoanActivity {
  loan_id: number;
  loan_number: string;
  customer_name: string;
  principal_amount: number;
  loan_date: string;
  status: string;
}

export interface RecentPaymentActivity {
  payment_id: number;
  loan_number: string;
  customer_name: string;
  amount_paid: number;
  payment_date: string;
  payment_mode: string;
}

export interface RecentCustomerActivity {
  customer_id: number;
  customer_code: string;
  customer_name: string;
  mobile: string;
  created_at: string;
}

export interface RecentActivityResponse {
  recent_loans: RecentLoanActivity[];
  recent_payments: RecentPaymentActivity[];
  recent_customers: RecentCustomerActivity[];
}
