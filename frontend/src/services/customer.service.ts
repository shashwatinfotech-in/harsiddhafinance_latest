import { apiRequest } from './api';
import type { 
  CustomerResponse, 
  CustomerListResponse, 
  CreateCustomerRequest, 
  UpdateCustomerRequest,
  CustomerCommentResponse,
  AddCommentRequest
} from '@/contracts/customer.contract';

export async function getCustomers(
  page = 1, 
  perPage = 10, 
  search?: string,
  startDate?: string,
  endDate?: string
): Promise<CustomerListResponse> {
  const queryParams = new URLSearchParams({
    skip: ((page - 1) * perPage).toString(),
    limit: perPage.toString()
  });
  
  if (startDate) queryParams.append('start_date', startDate);
  if (endDate) queryParams.append('end_date', endDate);
  
  const customers = await apiRequest<CustomerResponse[]>(`/customers?${queryParams.toString()}`);
  
  // Note: For now, frontend will handle the search filtering until backend implements it.
  // The backend currently returns all requested items inside an ApiResponse `data` field (which apiRequest unpacks).
  
  return { 
    customers, 
    total: customers.length, // Ideally backend should return total count for pagination
    page, 
    per_page: perPage 
  };
}

export async function getCustomer(id: number): Promise<CustomerResponse> {
  return await apiRequest<CustomerResponse>(`/customers/${id}`);
}

export async function createCustomer(data: CreateCustomerRequest): Promise<CustomerResponse> {
  return await apiRequest<CustomerResponse>('/customers', {
    method: 'POST',
    body: data
  });
}

export async function updateCustomer(id: number, data: UpdateCustomerRequest): Promise<CustomerResponse> {
  return await apiRequest<CustomerResponse>(`/customers/${id}`, {
    method: 'PUT',
    body: data
  });
}

export async function activateCustomer(id: number): Promise<CustomerResponse> {
  return await apiRequest<CustomerResponse>(`/customers/${id}/activate`, {
    method: 'PATCH'
  });
}

export async function deactivateCustomer(id: number): Promise<CustomerResponse> {
  return await apiRequest<CustomerResponse>(`/customers/${id}/deactivate`, {
    method: 'PATCH'
  });
}

export async function getCustomerComments(id: number): Promise<CustomerCommentResponse[]> {
  return await apiRequest<CustomerCommentResponse[]>(`/customers/${id}/comments`);
}

export async function addCustomerComment(id: number, data: AddCommentRequest): Promise<CustomerCommentResponse> {
  return await apiRequest<CustomerCommentResponse>(`/customers/${id}/comments`, {
    method: 'POST',
    body: data
  });
}
