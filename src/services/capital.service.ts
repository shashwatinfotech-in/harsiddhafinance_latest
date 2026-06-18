import { apiRequest } from './api';
import type { 
  CapitalResponse, 
  CapitalTransactionListResponse, 
  AddCapitalRequest, 
  RemoveCapitalRequest 
} from '@/contracts/capital.contract';

export async function getCapital(): Promise<CapitalResponse> {
  return apiRequest<CapitalResponse>('/capital');
}

export async function addCapital(data: AddCapitalRequest): Promise<CapitalResponse> {
  return apiRequest<CapitalResponse>('/capital/add', {
    method: 'POST',
    body: data,
  });
}

export async function removeCapital(data: RemoveCapitalRequest): Promise<CapitalResponse> {
  return apiRequest<CapitalResponse>('/capital/withdraw', {
    method: 'POST',
    body: data,
  });
}

export async function getCapitalTransactions(
  page = 1, 
  perPage = 10,
  startDate?: string,
  endDate?: string
): Promise<CapitalTransactionListResponse> {
  let query = `/capital/transactions?page=${page}&per_page=${perPage}`;
  if (startDate) {
    query += `&start_date=${startDate}`;
  }
  if (endDate) {
    query += `&end_date=${endDate}`;
  }
  return apiRequest<CapitalTransactionListResponse>(query);
}
