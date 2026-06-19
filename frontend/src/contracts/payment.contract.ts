// ===== Payment Contracts =====

export interface PaymentResponse {
  payment_id: number;
  loan_id: number;
  loan_number?: string;
  customer_name?: string;
  payment_date: string;
  amount_paid: number;
  principal_before: number;
  principal_after: number;
  interest_till_payment: number;
  days_elapsed: number;
  payment_mode: 'CASH' | 'UPI' | 'BANK_TRANSFER' | 'CHEQUE';
  remarks: string | null;
  received_by: number;
  received_by_name?: string;
  created_at: string;
}

export interface CollectPaymentRequest {
  loan_id: number;
  amount_paid: number;
  payment_mode: 'CASH' | 'UPI' | 'BANK_TRANSFER' | 'CHEQUE';
  payment_date: string;
  remarks?: string;
}

export interface PaymentHistoryResponse {
  payments: PaymentResponse[];
  total: number;
  page: number;
  per_page: number;
}
