// Centralized API Configuration
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api';

interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
}

export class APIError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
    this.name = 'APIError';
  }
}

export async function apiRequest<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
  // Validate that endpoint is a relative API path
  if (typeof endpoint !== 'string') {
    throw new Error('Endpoint must be a string');
  }

  // Reject absolute URLs to prevent SSRF and open redirect vulnerabilities
  if (endpoint.startsWith('http://') || endpoint.startsWith('https://') || endpoint.includes('://')) {
    throw new Error('Absolute URLs are not allowed');
  }

  // Reject path traversal attempts
  if (endpoint.includes('..')) {
    throw new Error('Path traversal is not allowed');
  }

  // Build URL securely using the URL constructor
  const baseStr = API_BASE_URL.endsWith('/') ? API_BASE_URL : `${API_BASE_URL}/`;
  const pathStr = endpoint.startsWith('/') ? endpoint.slice(1) : endpoint;
  
  let url: string;
  try {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost';
    const baseUrl = new URL(baseStr, origin);
    // The URL constructor inherently encodes path segments where required and parses query params
    const parsedUrl = new URL(pathStr, baseUrl);
    url = parsedUrl.toString();
  } catch (err) {
    throw new Error('Invalid URL constructed from endpoint');
  }
  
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
      console.error('[API Error Response]', endpoint, ':', data);
      
      // Handle FastAPI validation errors (422)
      if (response.status === 422 && data?.detail && Array.isArray(data.detail)) {
        const validationMsg = data.detail.map((err: any) => `${err.loc.join('.')} - ${err.msg}`).join(', ');
        throw new APIError(`Validation Error: ${validationMsg}`, response.status);
      }
      
      // Handle standard FastAPI HTTPException details
      if (data?.detail && typeof data.detail === 'string') {
        throw new APIError(data.detail, response.status);
      }
      
      throw new APIError(data?.message || `API Error: ${response.status} ${response.statusText}`, response.status);
    }

    // Our FastAPI backend wraps everything in { success: true, message: "...", data: {...} }
    // We return the actual data payload to keep the service layer clean
    if (data && typeof data === 'object' && 'success' in data && 'data' in data) {
      if (!data.success) {
        throw new APIError(data.message || 'API operation failed', response.status || 400);
      }
      return data.data as T;
    }

    // Fallback if the response isn't wrapped
    return data as T;
  } catch (error: any) {
    if (error?.name === 'AbortError' || error?.code === 'ERR_CANCELED') {
      // Silently propagate cancellation
      throw error;
    }
    console.error('[API Error]', endpoint, ':', error);
    throw error;
  }
}
