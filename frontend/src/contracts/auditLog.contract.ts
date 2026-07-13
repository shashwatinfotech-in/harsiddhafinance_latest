export interface AuditLogResponse {
  audit_id: number;
  created_at: string;
  request_id?: string;
  execution_time_ms?: number;
  
  user_id?: number;
  username?: string;
  role?: string;
  
  module: string;
  entity_type: string;
  entity_id?: string;
  
  business_date?: string;
  business_identifier?: string;
  
  action: string;
  event_type: string;
  description?: string;
  
  old_values?: Record<string, any>;
  new_values?: Record<string, any>;
  changed_fields?: string[];
  
  ip_address?: string;
  user_agent?: string;
  request_method?: string;
  endpoint?: string;
  http_status?: number;
  
  remarks?: string;
  session_id?: string;
}

export interface AuditLogPaginatedResponse {
  total: number;
  logs: AuditLogResponse[];
}

export interface AuditLogFilters {
  skip?: number;
  limit?: number;
  start_date?: string;
  end_date?: string;
  module?: string;
  action?: string;
  user_id?: number;
}
