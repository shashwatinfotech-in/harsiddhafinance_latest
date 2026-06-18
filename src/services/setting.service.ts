import { apiRequest } from './api';

export interface SystemSettings {
  COMPANY_NAME: string;
  DEFAULT_INTEREST_RATE: string;
  DEFAULT_FY: string;
  LANGUAGE: string;
  FY_PREFIX: string;
  DEFAULT_LOAN_STATUS: string;
}

export async function getSettings(): Promise<SystemSettings> {
  return await apiRequest<SystemSettings>('/settings');
}

export async function updateSettings(data: Partial<SystemSettings>): Promise<SystemSettings> {
  return await apiRequest<SystemSettings>('/settings', {
    method: 'PUT',
    body: data
  });
}
