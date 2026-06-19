// Centralized API Configuration
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api';

interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
}

export async function apiRequest<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
  const url = `${API_BASE_URL}${endpoint}`;
  
  // Future JWT Token support can be added here
  const token = localStorage.getItem('token');
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...options.headers,
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };

  try {
    const { body, ...restOptions } = options;
    const response = await fetch(url, {
      ...restOptions,
      headers,
      cache: 'no-store',
      ...(body ? { body: JSON.stringify(body) } : {}),
    });

    // Check for empty response (e.g. 204 No Content)
    if (response.status === 204) {
      return {} as T;
    }

    const data = await response.json().catch(() => null);

    if (!response.ok) {
      console.error(`[API Error Response] ${endpoint}:`, data);
      
      // Handle FastAPI validation errors (422)
      if (response.status === 422 && data?.detail && Array.isArray(data.detail)) {
        const validationMsg = data.detail.map((err: any) => `${err.loc.join('.')} - ${err.msg}`).join(', ');
        throw new Error(`Validation Error: ${validationMsg}`);
      }
      
      // Handle standard FastAPI HTTPException details
      if (data?.detail && typeof data.detail === 'string') {
        throw new Error(data.detail);
      }
      
      throw new Error(data?.message || `API Error: ${response.status} ${response.statusText}`);
    }

    // Our FastAPI backend wraps everything in { success: true, message: "...", data: {...} }
    // We return the actual data payload to keep the service layer clean
    if (data && typeof data === 'object' && 'success' in data && 'data' in data) {
      if (!data.success) {
        throw new Error(data.message || 'API operation failed');
      }
      return data.data as T;
    }

    // Fallback if the response isn't wrapped
    return data as T;
  } catch (error) {
    console.error(`[API Error] ${endpoint}:`, error);
    throw error;
  }
}
