import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getNotifications, markAsRead, markAllAsRead } from '@/services/notification.service';
import type { NotificationResponse } from '@/contracts/notification.contract';
import { formatDateTime } from '@/utils/format';
import { toast } from 'sonner';
import { 
  Bell, 
  CheckCheck, 
  AlertCircle,
  Info,
  Banknote,
  CheckCircle2
} from 'lucide-react';

export function NotificationsPage() {
  const { t } = useTranslation();
  const [notifications, setNotifications] = useState<NotificationResponse[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  const fetchNotifications = async () => {
    setIsLoading(true);
    try {
      const response = await getNotifications(1, 20);
      setNotifications(response.notifications);
      setUnreadCount(response.unread_count);
    } catch (error) {
      console.error("Failed to fetch notifications", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, []);

  const handleMarkAsRead = async (id: number) => {
    try {
      await markAsRead(id);
      setNotifications(notifications.map(n => 
        n.notification_id === id ? { ...n, is_read: true } : n
      ));
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch (error) {
      console.error(error);
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      await markAllAsRead();
      setNotifications(notifications.map(n => ({ ...n, is_read: true })));
      setUnreadCount(0);
      toast.success(t('messages.allNotificationsMarkedAsRead'));
    } catch (error) {
      toast.error(t('messages.failedToMarkAllAsRead'));
    }
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'LOAN_DUE': return <AlertCircle className="w-5 h-5 text-amber-500" />;
      case 'PAYMENT_RECEIVED': return <CheckCircle2 className="w-5 h-5 text-emerald-500" />;
      case 'CAPITAL_ALERT': return <Banknote className="w-5 h-5 text-rose-500" />;
      default: return <Info className="w-5 h-5 text-blue-500" />;
    }
  };

  return (
    <div className="space-y-6 animate-fade-in max-w-4xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center">
            <Bell className="w-6 h-6 mr-3 text-primary" />
            {t('nav.notifications')}
            {unreadCount > 0 && (
              <span className="ml-3 px-2.5 py-0.5 rounded-full text-xs font-medium bg-primary text-primary-foreground">
                {unreadCount} New
              </span>
            )}
          </h1>
        </div>
        {unreadCount > 0 && (
          <button 
            onClick={handleMarkAllAsRead}
            className="flex items-center px-4 py-2 bg-muted text-foreground rounded-md shadow-sm hover:bg-muted/80 transition-colors"
          >
            <CheckCheck className="w-4 h-4 mr-2" />
            Mark all as read
          </button>
        )}
      </div>

      <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center text-muted-foreground">Loading...</div>
        ) : notifications.length === 0 ? (
          <div className="p-12 text-center text-muted-foreground flex flex-col items-center">
            <Bell className="w-12 h-12 mb-4 opacity-20" />
            <p>You're all caught up!</p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {notifications.map((notification) => (
              <div 
                key={notification.notification_id} 
                className={`p-4 flex gap-4 transition-colors ${!notification.is_read ? 'bg-primary/5' : 'hover:bg-muted/50'}`}
              >
                <div className="flex-shrink-0 mt-1">
                  {getIcon(notification.type)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-start mb-1">
                    <p className={`text-sm font-medium ${!notification.is_read ? 'text-foreground' : 'text-muted-foreground'}`}>
                      {notification.title}
                    </p>
                    <p className="text-xs text-muted-foreground whitespace-nowrap ml-4">
                      {formatDateTime(notification.created_at)}
                    </p>
                  </div>
                  <p className={`text-sm ${!notification.is_read ? 'text-foreground/90' : 'text-muted-foreground'}`}>
                    {notification.message}
                  </p>
                </div>
                {!notification.is_read && (
                  <div className="flex-shrink-0 flex items-center">
                    <button
                      onClick={() => handleMarkAsRead(notification.notification_id)}
                      className="w-2 h-2 rounded-full bg-primary hover:scale-150 transition-transform"
                      title="Mark as read"
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
