export interface AuditLog {
  audit_id: string;
  request_id: string;
  timestamp: string;
  user_id: number | null;
  username: string | null;
  role: string | null;
  module: string;
  entity_type: string;
  entity_id: string | null;
  action: string;
  event_type: 'INFO' | 'WARNING' | 'ERROR' | 'CRITICAL';
  description: string;
  ip_address: string | null;
  user_agent: string | null;
  old_values: any | null;
  new_values: any | null;
  changed_fields: string[] | null;
}

export interface AuditLogResponse {
  success: boolean;
  message: string;
  data: AuditLog | AuditLog[];
  meta?: {
    total: number;
    skip: number;
    limit: number;
  };
}
