import type { 
  CapitalResponse, 
  CapitalTransactionListResponse, 
  AddCapitalRequest, 
  RemoveCapitalRequest 
} from '@/contracts/capital.contract';

export async function getCapital(): Promise<CapitalResponse> {
  // TODO: GET /api/capital — FastAPI integration
  return {
    capital_id: 0,
    total_capital: 0,
    available_capital: 0,
    capital_deployed: 0,
    created_by: 0,
    created_at: ''
  };
}

export async function addCapital(data: AddCapitalRequest): Promise<CapitalResponse> {
  // TODO: POST /api/capital/add — FastAPI integration
  return {} as CapitalResponse;
}

export async function removeCapital(data: RemoveCapitalRequest): Promise<CapitalResponse> {
  // TODO: POST /api/capital/remove — FastAPI integration
  return {} as CapitalResponse;
}

export async function getCapitalTransactions(page = 1, perPage = 10): Promise<CapitalTransactionListResponse> {
  // TODO: GET /api/capital/transactions?page={page}&per_page={perPage} — FastAPI integration
  return { transactions: [], total: 0, page, per_page: perPage };
}
