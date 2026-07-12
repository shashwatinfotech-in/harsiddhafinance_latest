export interface RokadMelResponse {
  rokad_id: number;
  business_date: string;
  opening_balance: number;
  capital_added: number;
  capital_removed: number;
  loan_disbursed: number;
  loan_collection: number;
  closing_balance: number;
  status: 'DRAFT' | 'VERIFIED';
  
  generated_by: number;
  generated_at: string;
  generated_by_name?: string | null;
  
  verified_by?: number | null;
  verified_at?: string | null;
  verified_by_name?: string | null;
  
  total_transactions?: number;
}

export interface RokadMelGenerateRequest {
  business_date: string;
}

export interface RokadMelListResponse {
  rokad_mels: RokadMelResponse[];
  total: number;
  page: number;
  per_page: number;
}

export interface DailyTransactionResponse {
  time: string;
  transaction_type: string;
  module: string;
  reference_number?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  full_name?: string | null;    // Computed: "First Last"
  loan_number?: string | null;
  description: string;
  amount: number;
  performed_by?: string | null;
}
