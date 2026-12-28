"use client";

import { getNotificationIntlParams } from "@/lib/helpers/notification-content";
import { useCurrentUser } from "@/lib/hooks/use-auth";
import { useDesktopNotifications } from "@/lib/hooks/use-desktop-notifications";
import { useNotificationStream } from "@/lib/hooks/use-notification-stream";
import { Notification } from "@/lib/models/notification";
import {
  useDeleteNotificationMutation,
  useLatestNotificationsQuery,
  useMarkAllNotificationsAsReadMutation,
  useMarkNotificationAsReadMutation,
} from "@/lib/queries/notifications.queries";
import { cn } from "@/lib/utils/cn";
import { richIntl } from "@/lib/utils/rich-intl";
import { Bell, Cog, FolderOpenDot, Ticket, UserCircle } from "lucide-react";
import { useFormatter, useNow, useTranslations } from "next-intl";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "../ui/button";
import {
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverTrigger,
} from "../ui/popover";
import { Separator } from "../ui/separator";
import { Spinner } from "../ui/spinner";

const notificationIconRecord: Record<string, React.ReactNode> = {
  system: <Cog size={16} />,
  project: <FolderOpenDot size={16} />,
  user: <UserCircle size={16} />,
  ticket: <Ticket size={16} />,
};

export default function UserNotification() {
  const user = useCurrentUser();
  useNotificationStream();
  const { permission, requestPermission } = useDesktopNotifications();
  const { data, isLoading } = useLatestNotificationsQuery(Boolean(user));

  const hasUnreadNotifications = data?.hasUnreadNotifications ?? false;
  const notifications = data?.notifications ?? [];

  const handleBellClick = () => {
    if (permission === "default") {
      void requestPermission();
    }
  };

  return (
    <Popover>
      <PopoverTrigger asChild data-slot="user-notification-bell">
        <button type="button" className="relative" onClick={handleBellClick}>
          <Bell className="text-primary" size={20} />

          {hasUnreadNotifications && (
            <span className="absolute -top-0.5 -right-0.5 bg-primary text-white rounded-full w-3 h-3 flex items-center justify-center text-xs" />
          )}
        </button>
      </PopoverTrigger>

      <PopoverContent className="w-80 py-3! px-0! rounded-xl" align="end">
        {isLoading ? (
          <div className="flex justify-center">
            <Spinner />
          </div>
        ) : (
          <NotificationItems
            notifications={notifications}
            hasUnreadNotifications={hasUnreadNotifications}
          />
        )}
      </PopoverContent>
    </Popover>
  );
}

function NotificationItems({
  notifications,
  hasUnreadNotifications,
}: {
  notifications: Notification[];
  hasUnreadNotifications: boolean;
}) {
  const now = useNow();
  const format = useFormatter();
  const t = useTranslations("notifications");

  const markAsReadMutation = useMarkNotificationAsReadMutation();
  const markAllAsReadMutation = useMarkAllNotificationsAsReadMutation();
  const deleteMutation = useDeleteNotificationMutation();

  const setContentNotification = (notification: Notification) => {
    return t.rich(notification.code, {
      ...getNotificationIntlParams(notification),
      ...richIntl,
    });
  };

  const markNotificationAsRead = async (notificationId: string) => {
    try {
      await markAsReadMutation.mutateAsync(notificationId);
      toast.success(t("notification_marked_as_read"));
    } catch (error) {
      console.error(error);
      toast.error(t("notification_mark_as_read_failed"));
    }
  };

  const markAllNotificationsAsRead = async () => {
    try {
      await markAllAsReadMutation.mutateAsync();
      toast.success(t("notification_marked_all_as_read"));
    } catch (error) {
      console.error(error);
      toast.error(t("notification_mark_all_as_read_failed"));
    }
  };

  const deleteNotification = async (notificationId: string) => {
    try {
      await deleteMutation.mutateAsync(notificationId);
      toast.success(t("notification_deleted"));
    } catch (error) {
      console.error(error);
      toast.error(t("notification_delete_failed"));
    }
  };

  return (
    <div>
      {notifications.length > 0 ? (
        <div>
          <div className="flex justify-between items-center gap-2 px-3 mb-4">
            <p>{t("notifications")}</p>

            <Button
              size="sm"
              className="rounded-sm"
              disabled={!hasUnreadNotifications}
              onClick={markAllNotificationsAsRead}
              variant={hasUnreadNotifications ? "default" : "outline"}
            >
              {t("mark_all_as_read")}
            </Button>
          </div>

          <div className="grid gap-2">
            {notifications.map((notification, index) => (
              <div key={notification.id}>
                {!index && <Separator />}

                <div className="group flex items-start gap-2 rounded-md transition px-5 py-2">
                  <div
                    className={cn(
                      "rounded-md p-1.5",
                      notification.read
                        ? "bg-black/20 text-black dark:bg-white/20 dark:text-white"
                        : "bg-primary/40 text-primary",
                    )}
                  >
                    <div className="relative">
                      {notificationIconRecord[notification.type]}

                      {!notification.read && (
                        <span className="absolute -top-2 -left-2 bg-primary text-white rounded-full w-3 h-3 flex items-center justify-center text-xs"></span>
                      )}
                    </div>
                  </div>

                  <div>
                    <p className="text-sm line-clamp-2">
                      {setContentNotification(notification)}
                    </p>

                    <p className="text-xs text-muted-foreground my-1">
                      {format.relativeTime(
                        Math.min(
                          new Date(notification.createdAt).getTime(),
                          now.getTime(),
                        ),
                        now,
                      )}
                    </p>

                    <div className="flex gap-2">
                      {!notification.read && (
                        <Button
                          size="xs"
                          className="rounded-sm"
                          onClick={() =>
                            markNotificationAsRead(notification.id)
                          }
                        >
                          {t("mark_as_read")}
                        </Button>
                      )}

                      <Button
                        size="xs"
                        variant="destructive"
                        className="rounded-sm"
                        onClick={() => deleteNotification(notification.id)}
                      >
                        {t("delete")}
                      </Button>
                    </div>
                  </div>
                </div>

                <Separator />
              </div>
            ))}
          </div>
        </div>
      ) : (
        <>
          <p className="px-3 pb-3">{t("notifications")}</p>

          <p className="text-center text-gray-600 dark:text-gray-400 text-sm">
            {t("notifications_not_found")}
          </p>
        </>
      )}

      <PopoverClose asChild>
        <Link
          href="/notifications"
          className="rounded-sm max-w-28 flex justify-center items-center mx-auto w-full transition bg-primary hover:bg-primary/80 text-white p-1.5 text-center mt-3"
        >
          {t("view_all")}
        </Link>
      </PopoverClose>
    </div>
  );
}
