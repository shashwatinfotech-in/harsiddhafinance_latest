import { apiRequest } from './api';
import type { 
  DashboardStatsResponse, 
  DashboardAlertsResponse, 
  RecentActivityResponse 
} from '@/contracts/dashboard.contract';

export async function getDashboardStats(startDate?: string, endDate?: string): Promise<DashboardStatsResponse> {
  let query = '/dashboard/stats';
  const params: string[] = [];
  if (startDate) params.push(`start_date=${startDate}`);
  if (endDate) params.push(`end_date=${endDate}`);
  if (params.length > 0) {
    query += `?${params.join('&')}`;
  }
  return apiRequest<DashboardStatsResponse>(query);
}

export async function getDashboardAlerts(startDate?: string, endDate?: string): Promise<DashboardAlertsResponse> {
  let query = '/dashboard/alerts';
  const params: string[] = [];
  if (startDate) params.push(`start_date=${startDate}`);
  if (endDate) params.push(`end_date=${endDate}`);
  if (params.length > 0) {
    query += `?${params.join('&')}`;
  }
  return apiRequest<DashboardAlertsResponse>(query);
}

export async function getRecentActivity(startDate?: string, endDate?: string): Promise<RecentActivityResponse> {
  let query = '/dashboard/recent-activity';
  const params: string[] = [];
  if (startDate) params.push(`start_date=${startDate}`);
  if (endDate) params.push(`end_date=${endDate}`);
  if (params.length > 0) {
    query += `?${params.join('&')}`;
  }
  return apiRequest<RecentActivityResponse>(query);
}
