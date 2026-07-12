import { apiRequest } from './api';
import type { 
  RokadMelResponse, 
  RokadMelListResponse, 
  GenerateRokadMelRequest,
  DailyTransactionResponse
} from '@/contracts/rokadmel.contract';

export async function getRokadMelSummary(business_date: string): Promise<RokadMelResponse> {
  return apiRequest<RokadMelResponse>(`/rokad-mel/${business_date}`);
}

export async function getRokadMelTransactions(business_date: string): Promise<DailyTransactionResponse[]> {
  return apiRequest<DailyTransactionResponse[]>(`/rokad-mel/${business_date}/transactions`);
}

export async function generateDailySummary(data: GenerateRokadMelRequest): Promise<RokadMelResponse> {
  return apiRequest<RokadMelResponse>(`/rokad-mel/generate`, {
    method: 'POST',
    body: data,
  });
}

export async function verifyRokadMel(business_date: string): Promise<RokadMelResponse> {
  return apiRequest<RokadMelResponse>(`/rokad-mel/${business_date}/verify`, {
    method: 'PATCH',
  });
}

export async function getRokadMelList(page = 1, perPage = 100): Promise<RokadMelListResponse> {
  const skip = (page - 1) * perPage;
  return apiRequest<RokadMelListResponse>(`/rokad-mel?skip=${skip}&limit=${perPage}`);
}
