import type { 
  RokadMelResponse, 
  RokadMelListResponse, 
  GenerateRokadMelRequest 
} from '@/contracts/rokadmel.contract';

export async function getRokadMel(page = 1, perPage = 10, date?: string): Promise<RokadMelListResponse> {
  // TODO: GET /api/rokad-mel?page={page}&per_page={perPage}&date={date} — FastAPI integration
  return { records: [], total: 0, page, per_page: perPage };
}

export async function generateDailySummary(data: GenerateRokadMelRequest): Promise<RokadMelResponse> {
  // TODO: POST /api/rokad-mel/generate — FastAPI integration
  return {} as RokadMelResponse;
}
