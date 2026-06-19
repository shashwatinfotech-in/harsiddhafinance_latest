// ===== Common Frontend Types =====

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  per_page: number;
}

export interface DateRange {
  from: string;
  to: string;
}

export interface SelectOption {
  value: string;
  label: string;
}

export interface FinancialYear {
  value: string;   // e.g. "2025-26"
  label: string;   // e.g. "FY 2025-26"
  startDate: string; // e.g. "2025-04-01"
  endDate: string;   // e.g. "2026-03-31"
}
