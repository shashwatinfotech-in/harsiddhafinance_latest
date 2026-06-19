// ===== Loan Contracts =====

export interface LoanResponse {
  loan_id: number;
  loan_number: string;
  customer_id: number;
  customer_code: string;
  customer_name: string;
  principal_amount: number;
  current_principal_amount: number;
  annual_interest_rate: number;
  duration_months: number;
  loan_date: string;
  tentative_return_date: string;
  // Backend-calculated fields
  total_interest_accrued: number;
  interest_till_today: number;
  today_interest: number;
  total_amount_collected: number;
  last_payment_date: string | null;
  remarks: string | null;
  status: 'ACTIVE' | 'OVERDUE' | 'CLOSED';
  created_by: number;
  created_by_name?: string;
  created_at: string;
  
  // New dynamically computed fields from Phase 1 requirements
  outstanding: number;
  days_running: number;
  daily_interest: number;
}

export interface LoanListResponse {
  loans: LoanResponse[];
  total: number;
}

export interface LoanDetailResponse extends LoanResponse {
  customer: {
    customer_id: number;
    customer_code: string;
    customer_name: string;
    mobile: string;
  };
  payments: PaymentInLoanResponse[];
}

export interface PaymentInLoanResponse {
  payment_id: number;
  payment_date: string;
  amount_paid: number;
  principal_before: number;
  principal_after: number;
  interest_till_payment: number;
  days_elapsed: number;
  payment_mode: string;
  remarks: string | null;
  received_by_name?: string;
  created_at: string;
}

export interface CreateLoanRequest {
  customer_id: number;
  principal_amount: number;
  annual_interest_rate: number;
  duration_months: number;
  loan_date: string;
  tentative_return_date: string;
  remarks?: string;
}

export interface UpdateLoanRequest {
  remarks?: string;
}

export interface DashboardSummaryResponse {
  active_loans: number;
  outstanding: number;
  interest_till_today: number;
  loans_given_today: number;
  total_capital: number;
  available_capital: number;
  deployed_capital: number;
}

// Response from GET /api/loans/{loan_id}/payment-due
export interface PaymentDueResponse {
  loan_id: number;
  loan_number: string;
  customer_name: string;
  current_principal: number;
  interest_till_today: number;
  days_since_last_payment: number;
  total_due: number;
}
