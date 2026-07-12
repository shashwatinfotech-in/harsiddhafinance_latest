import { apiRequest } from './api';
import type { 
  PaymentResponse, 
  PaymentHistoryResponse, 
  CollectPaymentRequest 
} from '@/contracts/payment.contract';

/**
 * Collect a payment for a loan.
 * POST /api/payments
 */
export async function collectPayment(data: CollectPaymentRequest): Promise<PaymentResponse> {
  return apiRequest<PaymentResponse>('/payments', {
    method: 'POST',
    body: data,
  });
}

/**
 * Get paginated payment history with optional filters.
 * GET /api/payments?skip=&limit=&loan_id=&customer_id=&...
 */
export async function getPaymentHistory(
  skip = 0,
  limit = 100,
  filters?: {
    loan_id?: number;
    customer_id?: number;
    start_date?: string;
    end_date?: string;
    payment_mode?: string;
    user_id?: number;
  }
): Promise<PaymentHistoryResponse> {
  let query = `/payments?skip=${skip}&limit=${limit}`;
  if (filters?.loan_id)      query += `&loan_id=${filters.loan_id}`;
  if (filters?.customer_id)  query += `&customer_id=${filters.customer_id}`;
  if (filters?.start_date)   query += `&start_date=${filters.start_date}`;
  if (filters?.end_date)     query += `&end_date=${filters.end_date}`;
  if (filters?.payment_mode) query += `&payment_mode=${filters.payment_mode}`;
  if (filters?.user_id)      query += `&user_id=${filters.user_id}`;
  return apiRequest<PaymentHistoryResponse>(query);
}

/**
 * Get a single payment by ID.
 * GET /api/payments/{id}
 */
export async function getPayment(paymentId: number): Promise<PaymentResponse> {
  return apiRequest<PaymentResponse>(`/payments/${paymentId}`);
}
