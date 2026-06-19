// ===== Notification Contracts =====

export interface NotificationResponse {
  notification_id: number;
  type: 'LOAN_DUE' | 'OVERDUE' | 'COLLECTION_REMINDER' | 'SYSTEM';
  title: string;
  message: string;
  reference_id: number | null;
  is_read: boolean;
  created_at: string;
}

export interface NotificationListResponse {
  notifications: NotificationResponse[];
  unread_count: number;
}
