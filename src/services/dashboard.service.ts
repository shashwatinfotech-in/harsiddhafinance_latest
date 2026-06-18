import type { 
  DashboardStatsResponse, 
  DashboardAlertsResponse, 
  RecentActivityResponse 
} from '@/contracts/dashboard.contract';

export async function getDashboardStats(filters?: Record<string, any>): Promise<DashboardStatsResponse> {
  // TODO: GET /api/dashboard/stats?date_range={filters.date_range} — FastAPI integration
  return {
    capital_deployed: 0,
    available_capital: 0,
    total_outstanding: 0,
    interest_till_today: 0,
    todays_interest: 0,
    active_loans: 0,
    total_customers: 0,
    todays_collection: 0,
    loans_given_today: 0,
    payments_collected_today: 0,
    capital_added_today: 0,
  };
}

export async function getDashboardAlerts(): Promise<DashboardAlertsResponse> {
  // TODO: GET /api/dashboard/alerts — FastAPI integration
  return {
    loans_due_today: [],
    overdue_loans: [],
    high_outstanding_customers: [],
    recent_comments: []
  };
}

export async function getRecentActivity(): Promise<RecentActivityResponse> {
  // TODO: GET /api/dashboard/recent-activity — FastAPI integration
  return {
    recent_loans: [],
    recent_payments: [],
    recent_customers: []
  };
}
