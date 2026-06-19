// ===== Report Contracts =====

export interface ReportRequest {
  report_type: 'customer' | 'loan' | 'payment' | 'outstanding' | 'interest' | 'capital' | 'rokad_mel' | 'customer_statement' | 'loan_statement' | 'collection_summary';
  from_date?: string;
  to_date?: string;
  month?: number;
  year?: number;
  customer_id?: number;
  status?: string;
  format: 'pdf' | 'excel';
}

export interface ReportResponse {
  report_id: number;
  report_type: string;
  file_url: string;
  generated_at: string;
  generated_by_name?: string;
}
