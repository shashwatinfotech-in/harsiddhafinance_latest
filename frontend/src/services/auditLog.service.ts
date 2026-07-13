import type { AuditLogResponse, AuditLogPaginatedResponse, AuditLogFilters } from '@/contracts/auditLog.contract';
import { apiRequest } from './api';

export async function getAuditLogs(filters: AuditLogFilters = {}, options?: RequestInit): Promise<AuditLogPaginatedResponse> {
  const cleanFilters = Object.fromEntries(
    Object.entries(filters).filter(([_, value]) => value !== undefined && value !== null && value !== '')
  );

  const queryParams = new URLSearchParams(cleanFilters as Record<string, string>);
  const queryString = queryParams.toString();
  const url = `/audit-logs${queryString ? `?${queryString}` : ''}`;

  return apiRequest<AuditLogPaginatedResponse>(url, options);
}

export async function getAuditLogById(auditId: number, options?: RequestInit): Promise<AuditLogResponse> {
  return apiRequest<AuditLogResponse>(`/audit-logs/${auditId}`, options);
}
