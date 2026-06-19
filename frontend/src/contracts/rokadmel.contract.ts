// ===== Rokad Mel Contracts =====

export interface RokadMelResponse {
  rokad_id: number;
  business_date: string;
  opening_balance: number;
  capital_added: number;
  capital_removed: number;
  loan_disbursed: number;
  collections_received: number;
  closing_balance: number;
  verified_by: number | null;
  verified_by_name?: string;
  created_at: string;
}

export interface RokadMelListResponse {
  records: RokadMelResponse[];
  total: number;
  page: number;
  per_page: number;
}

export interface GenerateRokadMelRequest {
  business_date: string;
}
