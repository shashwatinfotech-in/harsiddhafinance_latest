import { apiRequest } from './api';
import type { 
  RokadMelResponse, 
  RokadMelListResponse, 
  RokadMelGenerateRequest, 
  DailyTransactionResponse 
} from '@/contracts/rokad_mel.contract';

export async function getRokadMels(page = 1, perPage = 20): Promise<RokadMelListResponse> {
  const skip = (page - 1) * perPage;
  return apiRequest<RokadMelListResponse>(`/rokad-mel?skip=${skip}&limit=${perPage}`);
}

export async function getRokadMel(businessDate: string): Promise<RokadMelResponse> {
  return apiRequest<RokadMelResponse>(`/rokad-mel/${businessDate}`);
}

export async function getDailyTransactions(businessDate: string): Promise<DailyTransactionResponse[]> {
  return apiRequest<DailyTransactionResponse[]>(`/rokad-mel/${businessDate}/transactions`);
}

export async function generateRokadMel(data: RokadMelGenerateRequest): Promise<RokadMelResponse> {
  return apiRequest<RokadMelResponse>('/rokad-mel/generate', {
    method: 'POST',
    body: data,
  });
}

export async function verifyRokadMel(businessDate: string): Promise<RokadMelResponse> {
  return apiRequest<RokadMelResponse>(`/rokad-mel/${businessDate}/verify`, {
    method: 'PATCH',
  });
}
