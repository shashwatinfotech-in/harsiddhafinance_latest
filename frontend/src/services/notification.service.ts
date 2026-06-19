import type { NotificationListResponse } from '@/contracts/notification.contract';

export async function getNotifications(page = 1, perPage = 10): Promise<NotificationListResponse> {
  // TODO: GET /api/notifications?page={page}&per_page={perPage} — FastAPI integration
  return { notifications: [], unread_count: 0 };
}

export async function markAsRead(notificationId: number): Promise<void> {
  // TODO: POST /api/notifications/{notificationId}/read — FastAPI integration
  return;
}

export async function markAllAsRead(): Promise<void> {
  // TODO: POST /api/notifications/read-all — FastAPI integration
  return;
}
