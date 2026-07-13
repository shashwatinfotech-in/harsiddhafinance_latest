import { apiRequest } from '../api';

export interface ReportFilter {
  label: string;
  value: any;
}

export interface ReportColumn {
  key: string;
  header: string;
  align?: 'left' | 'center' | 'right';
  width?: string;
}

export interface ReportSummaryItem {
  label: string;
  value: any;
  highlight?: boolean;
}

export interface ReportMetadata {
  generated_on: string;
  generated_time: string;
  report_period?: string;
  financial_year: string;
  generated_by: string;
  branch: string;
  report_type: string;
  total_records: number;
}

export interface ReportResponse {
  metadata: ReportMetadata;
  filters: ReportFilter[];
  columns: ReportColumn[];
  data: any[];
  summary: ReportSummaryItem[];
}

export interface ReportRequest {
  report_type: string;
  start_date?: string;
  end_date?: string;
  business_date?: string;
  customer_id?: string;
  loan_id?: string;
  status?: string;
  payment_mode?: string;
  user_id?: string;
  module?: string;
  audit_action?: string;
  capital_transaction_type?: string;
}

export const generateReport = async (request: ReportRequest): Promise<ReportResponse> => {
  return apiRequest<ReportResponse>('/reports/generate', {
    method: 'POST',
    body: request,
  });
};
