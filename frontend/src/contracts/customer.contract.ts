// ===== Customer Contracts =====

export interface CustomerResponse {
  customer_id: number;
  customer_code: string;
  customer_name: string;
  mobile: string;
  email: string | null;
  aadhaar_number: string;
  pan_number: string | null;
  address: string | null;
  created_by: number;
  created_by_name?: string;
  created_at: string;
  updated_at: string;
  
  // Aggregation fields computed from loans
  loan_count: number;
  active_loan_count: number;
  total_outstanding: number;
  interest_till_today: number;

  // Summary fields — calculated by backend
  total_loans?: number;
  active_loans?: number;
  total_collected?: number;
  last_payment_date?: string | null;
}

export interface CustomerListResponse {
  customers: CustomerResponse[];
  total: number;
  page: number;
  per_page: number;
}

export interface CreateCustomerRequest {
  customer_name: string;
  mobile: string;
  email?: string;
  aadhaar_number: string;
  pan_number?: string;
  address?: string;
}

export interface UpdateCustomerRequest {
  customer_name?: string;
  mobile?: string;
  email?: string;
  aadhaar_number?: string;
  pan_number?: string;
  address?: string;
}

export interface CustomerCommentResponse {
  comment_id: number;
  customer_id: number;
  user_id: number;
  user_name?: string;
  comment_text: string;
  created_at: string;
}

export interface AddCommentRequest {
  comment_text: string;
}
