import type { 
  PaymentResponse, 
  PaymentHistoryResponse, 
  CollectPaymentRequest 
} from '@/contracts/payment.contract';

export async function collectPayment(data: CollectPaymentRequest): Promise<PaymentResponse> {
  // TODO: POST /api/payments — FastAPI integration
  return {} as PaymentResponse;
}

export async function getPaymentHistory(page = 1, perPage = 10, filters?: Record<string, any>): Promise<PaymentHistoryResponse> {
  // TODO: GET /api/payments?page={page}&per_page={perPage}&...filters — FastAPI integration
  return { payments: [], total: 0, page, per_page: perPage };
}
