import { apiRequest } from './api';
import type { 
  LoanListResponse, 
  LoanResponse, 
  CreateLoanRequest, 
  UpdateLoanRequest,
  DashboardSummaryResponse
} from '@/contracts/loan.contract';

export async function getLoans(skip: number = 0, limit: number = 100): Promise<LoanListResponse> {
  return apiRequest<LoanListResponse>(`/loans?skip=${skip}&limit=${limit}`);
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

export async function getDashboardSummary(): Promise<DashboardSummaryResponse> {
  return apiRequest<DashboardSummaryResponse>('/loans/dashboard-summary');
}

export async function getPaymentDue(loanId: number): Promise<any> {
  // Stub for Payment Module
  return {
    due_amount: 0,
    interest_due: 0,
    principal_due: 0
  };
}
