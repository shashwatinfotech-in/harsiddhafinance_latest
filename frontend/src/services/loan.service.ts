import { apiRequest } from './api';
import type { 
  LoanListResponse, 
  LoanResponse, 
  CreateLoanRequest, 
  UpdateLoanRequest,
  DashboardSummaryResponse,
  PaymentDueResponse
} from '@/contracts/loan.contract';

export async function getLoans(
  skip: number = 0, 
  limit: number = 100,
  startDate?: string,
  endDate?: string
): Promise<LoanListResponse> {
  let query = `/loans?skip=${skip}&limit=${limit}`;
  if (startDate) query += `&start_date=${startDate}`;
  if (endDate) query += `&end_date=${endDate}`;
  return apiRequest<LoanListResponse>(query);
}

export async function getLoan(loanId: number): Promise<LoanResponse> {
  return apiRequest<LoanResponse>(`/loans/${loanId}`);
}

export async function createLoan(data: CreateLoanRequest): Promise<LoanResponse> {
  return apiRequest<LoanResponse>('/loans', {
    method: 'POST',
    body: data,
  });
}

export async function updateLoan(loanId: number, data: UpdateLoanRequest): Promise<LoanResponse> {
  return apiRequest<LoanResponse>(`/loans/${loanId}`, {
    method: 'PUT',
    body: data,
  });
}

export async function getCustomerLoans(customerId: number): Promise<LoanResponse[]> {
  return apiRequest<LoanResponse[]>(`/customers/${customerId}/loans`);
}

export async function getDashboardSummary(startDate?: string, endDate?: string): Promise<DashboardSummaryResponse> {
  let query = '/loans/dashboard-summary';
  const params: string[] = [];
  if (startDate) params.push(`start_date=${startDate}`);
  if (endDate) params.push(`end_date=${endDate}`);
  if (params.length > 0) {
    query += `?${params.join('&')}`;
  }
  return apiRequest<DashboardSummaryResponse>(query);
}

/**
 * Fetches live loan details to display in the payment collection form.
 * Uses the same GET /loans/{loanId} endpoint that LoanDetailPage uses,
 * and maps the response to the expected PaymentDueResponse format.
 */
export async function getPaymentDue(loanId: number): Promise<PaymentDueResponse> {
  const loan = await getLoan(loanId);
  // Calculate days since last payment
  let daysSinceLast = loan.days_running;
  if (loan.last_payment_date) {
    const lastPmt = new Date(loan.last_payment_date);
    const today = new Date();
    const diffTime = Math.abs(today.getTime() - lastPmt.getTime());
    daysSinceLast = Math.floor(diffTime / (1000 * 60 * 60 * 24));
  }
  return {
    loan_id: loan.loan_id,
    loan_number: loan.loan_number,
    customer_name: loan.full_name,
    current_principal: loan.current_principal_amount,
    interest_till_today: loan.interest_till_today,
    days_since_last_payment: daysSinceLast,
    total_due: loan.outstanding
  };
}
