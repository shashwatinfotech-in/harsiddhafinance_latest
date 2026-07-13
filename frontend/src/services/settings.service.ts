import type { SettingsResponse, SettingsUpdateRequest } from '@/contracts/settings.contract';
import { apiRequest } from './api';

export async function getSettings(options?: RequestInit): Promise<SettingsResponse> {
  return await apiRequest<SettingsResponse>('/settings', options);
}

export async function updateSettings(data: SettingsUpdateRequest, options?: RequestInit): Promise<SettingsResponse> {
  return await apiRequest<SettingsResponse>('/settings', {
    method: 'PATCH',
    body: data,
    ...options
  });
}

export async function restoreDefaults(options?: RequestInit): Promise<SettingsResponse> {
  return await apiRequest<SettingsResponse>('/settings/restore-defaults', {
    method: 'POST',
    ...options
  });
}

export async function uploadLogo(file: File, options?: RequestInit): Promise<{ logo_url: string }> {
  const formData = new FormData();
  formData.append('file', file);
  
  // Since FormData cannot use JSON headers, we bypass standard Content-Type in headers
  // apiRequest handles authentication headers but Content-Type is normally JSON.
  // We can call fetch directly or adapt apiRequest. Let's see if api.ts allows custom headers.
  // In api.ts, it merges headers and defaults to Content-Type: application/json.
  // To bypass this, we should fetch manually or adapt.
  const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api';
  const token = localStorage.getItem('token');
  const headers: HeadersInit = {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options?.headers
  };
  
  const response = await fetch(`${API_BASE_URL}/settings/logo`, {
    method: 'POST',
    headers,
    body: formData,
    signal: options?.signal
  });
  
  const resData = await response.json().catch(() => null);
  
  if (!response.ok) {
    throw new Error(resData?.message || `Logo upload failed: ${response.status}`);
  }
  
  if (resData && typeof resData === 'object' && 'success' in resData && 'data' in resData) {
    if (!resData.success) {
      throw new Error(resData.message || 'Logo upload failed');
    }
    return resData.data as { logo_url: string };
  }
  
  return resData as { logo_url: string };
}
