import type { ReportRequest, ReportResponse } from '@/contracts/report.contract';

export async function generateReport(data: ReportRequest): Promise<ReportResponse> {
  // TODO: POST /api/reports/generate — FastAPI integration
  return {} as ReportResponse;
}

export async function getReportTypes(): Promise<string[]> {
  // TODO: GET /api/reports/types — FastAPI integration
  return [
    'customer',
    'loan',
    'payment',
    'outstanding',
    'interest',
    'capital',
    'rokad_mel',
    'customer_statement',
    'loan_statement',
    'collection_summary'
  ];
}
