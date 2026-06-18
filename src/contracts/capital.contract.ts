// ===== Capital Contracts =====

export interface CapitalResponse {
  capital_id: number;
  total_capital: number;
  available_capital: number;
  capital_deployed: number; // Calculated by backend: total - available
  collections_received?: number;
  created_by: number;
  created_at: string;
}

export interface AddCapitalRequest {
  amount: number;
  remarks?: string;
}

export interface RemoveCapitalRequest {
  amount: number;
  remarks?: string;
}

export interface CapitalTransactionResponse {
  transaction_id: number;
  transaction_type: 'ADD_CAPITAL' | 'REMOVE_CAPITAL' | 'LOAN_DISBURSEMENT' | 'PARTIAL_PAYMENT' | 'FULL_PAYMENT';
  amount: number;
  reference_type: string | null;
  reference_id: number | null;
  balance_before: number;
  balance_after: number;
  created_by: number;
  created_by_name?: string;
  created_at: string;
}

export interface CapitalTransactionListResponse {
  transactions: CapitalTransactionResponse[];
  total: number;
  page: number;
  per_page: number;
}
