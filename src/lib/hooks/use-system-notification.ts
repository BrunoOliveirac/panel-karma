"use client";

import { useCallback, useState } from "react";

export type SystemNotificationPermission =
  | NotificationPermission
  | "unsupported";

/**
 * Manage browser Notification API permission and desktop notification dispatch.
 * @returns Current permission state, permission requester, and notify helper.
 */
export function useSystemNotification() {
  const [permission, setPermission] = useState<SystemNotificationPermission>(
    () => {
      if (typeof window === "undefined" || !("Notification" in window)) {
        return "unsupported";
      }

      return Notification.permission;
    },
  );

  /**
   * Request desktop notification permission from the browser.
   * @returns The resulting permission state or "unsupported".
   */
  const requestPermission = useCallback(async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      return "unsupported" as const;
    }

    try {
      const result = await Notification.requestPermission();
      setPermission(result);
      return result;
    } catch {
      return Notification.permission;
    }
  }, []);

  /**
   * Show a native desktop notification and optionally run a callback on click.
   * @param title - Notification heading.
   * @param options - Standard Web Notification options.
   * @param onClick - Optional handler invoked when the user clicks the notification.
   * @returns The created Notification instance, or null if unavailable/denied.
   */
  const notify = useCallback(
    async (
      title: string,
      options?: NotificationOptions,
      onClick?: () => void,
    ) => {
      if (typeof window === "undefined" || !("Notification" in window)) {
        return null;
      }

      let currentPermission: SystemNotificationPermission =
        Notification.permission;

      if (currentPermission === "default") {
        currentPermission = await requestPermission();
      }

      if (currentPermission !== "granted") return null;

      try {
        const notification = new Notification(title, options);

        notification.onclick = () => {
          window.focus();
          onClick?.();
          notification.close();
        };

        return notification;
      } catch {
        return null;
      }
    },
    [requestPermission],
  );

  return { permission, requestPermission, notify };
}
