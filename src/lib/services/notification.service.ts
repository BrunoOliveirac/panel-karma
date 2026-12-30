import { api } from "../client/axios";
import {
  LatestNotificationsResponse,
  NotificationListParams,
  NotificationListResponse,
} from "../models/notification";

/** Service layer for listing the logged-in user's notifications. */
export class NotificationService {
  /**
   * Get the latest notifications for the authenticated user.
   * @returns Latest notifications plus unread flag.
   */
  public getLatestNotifications =
    async (): Promise<LatestNotificationsResponse> => {
      const notifications = (
        await api.get<LatestNotificationsResponse>("/notifications/latest")
      ).data;

      return notifications;
    };

  /**
   * Get a cursor-paginated slice of notifications for the authenticated user.
   * @param params Cursor, optional pageSize, search query and status tab.
   * @returns Notifications, hasMore flag, nextCursor and tab counts.
   */
  public getNotifications = async ({
    cursor,
    pageSize,
    query,
    status,
  }: NotificationListParams): Promise<NotificationListResponse> => {
    return (
      await api.get<NotificationListResponse>("/notifications/list", {
        params: {
          cursor: cursor || undefined,
          pageSize,
          query,
          status,
        },
      })
    ).data;
  };

  /**
   * Mark a notification as read.
   * @param notificationId - The ID of the notification to mark as read.
   */
  public markNotificationAsRead = async (
    notificationId: string,
  ): Promise<void> => {
    await api.patch<void>(`/notifications/mark-as-read/${notificationId}`);
  };

  /**
   * Mark all notifications as read for the authenticated user.
   */
  public markAllNotificationsAsRead = async (): Promise<void> => {
    await api.patch<void>("/notifications/mark-all-as-read");
  };

  /**
   * Delete a notification.
   * @param notificationId - The ID of the notification to delete.
   */
  public deleteNotification = async (notificationId: string): Promise<void> => {
    await api.delete<void>(`/notifications/${notificationId}`);
  };
}
