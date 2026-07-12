import type { ReportRequest, ReportResponse } from '@/contracts/report.contract';
import { apiRequest } from './api';

export async function generateReport(data: ReportRequest, options?: RequestInit): Promise<ReportResponse> {
  const cleanPayload = Object.fromEntries(
    Object.entries(data).filter(([_, value]) => value !== undefined && value !== null && value !== '')
  );

  return apiRequest<ReportResponse>('/reports/generate', {
    method: 'POST',
    body: cleanPayload,
    ...options,
  });
}

export async function getReportTypes(options?: RequestInit): Promise<string[]> {
  return apiRequest<string[]>('/reports/types', options);
}
