import { apiRequest } from './api';
import type { UserResponse, CreateUserRequest, UpdateUserRequest, ChangePasswordRequest } from '@/contracts/user.contract';
import type { PaginatedResponse } from '@/types/common';

export async function getUsers(page = 1, perPage = 10, search?: string): Promise<PaginatedResponse<UserResponse>> {
  const params = new URLSearchParams({
    skip: ((page - 1) * perPage).toString(),
    limit: perPage.toString()
  });
  
  if (search) {
    params.append('search', search); // if backend supports it
  }

  // apiRequest already unwraps `{ success: true, data: [...] }` returning the actual data
  const data = await apiRequest<UserResponse[]>(`/users?${params.toString()}`);
  
  // Fake pagination total since backend currently just returns array
  return {
    items: data,
    total: data.length, 
    page,
    per_page: perPage
  };
}

export async function createUser(data: CreateUserRequest): Promise<UserResponse> {
  return await apiRequest<UserResponse>('/users', {
    method: 'POST',
    body: data
  });
}

export async function updateUser(id: number, data: UpdateUserRequest): Promise<UserResponse> {
  return await apiRequest<UserResponse>(`/users/${id}`, {
    method: 'PUT',
    body: data
  });
}

export async function activateUser(id: number): Promise<void> {
  await apiRequest(`/users/${id}/activate`, {
    method: 'PATCH'
  });
}

export async function deactivateUser(id: number): Promise<void> {
  await apiRequest(`/users/${id}/deactivate`, {
    method: 'PATCH'
  });
}

export async function changePassword(data: ChangePasswordRequest): Promise<void> {
  await apiRequest('/users/change-password', {
    method: 'POST',
    body: data
  });
}
