// ===== Payment Contracts =====
// Synchronized with backend app/schemas/payment.py

export interface PaymentResponse {
  payment_id: number;
  loan_id: number;
  payment_number: string;
  payment_date: string;
  amount_paid: number;
  payment_mode: 'CASH' | 'UPI' | 'BANK_TRANSFER' | 'CHEQUE';
  reference_number: string | null;
  remarks: string | null;

  // Allocation breakdown
  principal_component: number;
  interest_component: number;
  payment_type: 'PARTIAL' | 'FULL';

  // Running balance
  principal_before: number;
  principal_after: number;
  outstanding_before: number;
  outstanding_after: number;

  // Metadata
  created_by: number;
  created_at: string;

  // Enrichment fields (joined from Loan + Customer + User tables)
  loan_number?: string;
  first_name?: string;
  last_name?: string;
  full_name?: string;         // computed by backend
  received_by_name?: string;
}

export interface CollectPaymentRequest {
  loan_id: number;
  amount_paid: number;
  payment_mode: 'CASH' | 'UPI' | 'BANK_TRANSFER' | 'CHEQUE';
  payment_date: string;
  reference_number?: string;
  remarks?: string;
}

export interface PaymentHistoryResponse {
  payments: PaymentResponse[];
  total: number;
  page: number;
  per_page: number;
}
