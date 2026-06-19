import type { LoginRequest, LoginResponse, UserResponse } from '@/contracts/user.contract';
import { apiRequest } from './api';

export async function login(credentials: LoginRequest): Promise<LoginResponse> {
  const response = await apiRequest<{ access_token: string, token_type: string, user: UserResponse }>('/auth/login', {
    method: 'POST',
    body: credentials
  });
  
  return {
    access_token: response.access_token,
    token_type: response.token_type,
    user: response.user
  };
}

export async function logout(): Promise<void> {
  await apiRequest('/auth/logout', { method: 'POST' });
}

export async function getCurrentUser(): Promise<UserResponse> {
  return await apiRequest<UserResponse>('/auth/me');
}

export async function refreshToken(): Promise<LoginResponse> {
  // Not implemented per requirements
  return {} as LoginResponse;
}
