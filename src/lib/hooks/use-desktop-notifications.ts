"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef } from "react";
import { ChatMessageKindEnum } from "../enums/chat-message-kind.enum";
import { UserTypeEnum } from "../enums/user-type.enum";
import {
  buildChatNotificationBody,
  buildChatNotificationTitle,
  getChatNotificationTargetUrl,
} from "../helpers/chat-notification";
import { formatNotificationPlainText } from "../helpers/notification-content";
import { Notification } from "../models/notification";
import { useWebSocket } from "../providers/websocket-provider";
import { useChatStore } from "../store/use-chat-store";
import { useLoggedUserStore } from "../store/use-logged-user-store";
import { ChatMessageCreatedEvent } from "../ws/ws-types";
import { useNotificationStream } from "./use-notification-stream";
import { useSystemNotification } from "./use-system-notification";

const DEFAULT_NOTIFICATION_ICON = "/images/logo-icon.svg";

/**
 * Check whether the browser tab is currently visible and focused.
 * @returns True when the user is actively looking at this tab.
 */
function isTabActivelyFocused(): boolean {
  if (typeof document === "undefined") return false;

  const isVisible = document.visibilityState === "visible";
  const hasFocus =
    typeof document.hasFocus === "function" ? document.hasFocus() : true;

  return isVisible && hasFocus;
}

/**
 * Subscribe to SSE system notifications and WebSocket chat messages for
 * non-admin users (USER, MEMBER, SUPPORT) and dispatch native OS notifications.
 * @returns Browser notification permission state and permission requester.
 */
export function useDesktopNotifications() {
  const user = useLoggedUserStore((state) => state.user);
  const router = useRouter();
  const tNotifications = useTranslations("notifications");
  const tChat = useTranslations("chat");
  const { subscribeToStreamNotification } = useNotificationStream();
  const { subscribe } = useWebSocket();
  const { permission, requestPermission, notify } = useSystemNotification();

  const notifiedSystemIdsRef = useRef<Set<string>>(new Set());
  const notifiedMessageIdsRef = useRef<Set<string>>(new Set());

  const isEligibleUser = Boolean(user && user.type !== UserTypeEnum.ADMIN);

  /**
   * Dispatch a desktop notification for a system notification record once per ID.
   * @param item - Incoming system notification.
   */
  const dispatchSystemNotification = useCallback(
    (item: Notification) => {
      if (notifiedSystemIdsRef.current.has(item.id)) return;
      notifiedSystemIdsRef.current.add(item.id);

      const body = formatNotificationPlainText(tNotifications, item);
      if (!body) return;

      void notify(
        tNotifications("notifications"),
        {
          body,
          icon: DEFAULT_NOTIFICATION_ICON,
          tag: `system-notification-${item.id}`,
        },
        () => router.push("/notifications"),
      );
    },
    [notify, router, tNotifications],
  );

  /**
   * Dispatch a WhatsApp-style desktop notification for an incoming chat message.
   * @param event - Incoming WebSocket chat message event.
   */
  const dispatchChatNotification = useCallback(
    (event: ChatMessageCreatedEvent) => {
      if (!user) return;
      if (event.message.senderId === user.id) return;
      if (event.message.kind === ChatMessageKindEnum.SYSTEM) return;
      if (notifiedMessageIdsRef.current.has(event.message.id)) return;

      const isViewingThisChat =
        useChatStore.getState().activeChatId === event.chatId;

      if (isViewingThisChat && isTabActivelyFocused()) return;

      const body = buildChatNotificationBody(event.message, {
        image: tChat("media_image"),
        audio: tChat("media_audio"),
      });

      if (!body) return;

      notifiedMessageIdsRef.current.add(event.message.id);

      const title = buildChatNotificationTitle(event, tChat("unknown_user"));
      const targetUrl = getChatNotificationTargetUrl(event.chat);
      const icon =
        event.message.senderAvatar ||
        event.chat.otherUserAvatar ||
        DEFAULT_NOTIFICATION_ICON;

      void notify(
        title,
        {
          body,
          icon,
          tag: `chat-message-${event.message.id}`,
        },
        () => router.push(targetUrl),
      );
    },
    [notify, router, tChat, user],
  );

  useEffect(() => {
    if (!isEligibleUser) return;

    return subscribeToStreamNotification(({ notification, latestPromise }) => {
      if (notification) {
        dispatchSystemNotification(notification);
        return;
      }

      latestPromise
        .then((latest) => {
          const newest = latest.notifications[0];
          if (newest && !newest.read) {
            dispatchSystemNotification(newest);
          }
        })
        .catch(() => undefined);
    });
  }, [
    dispatchSystemNotification,
    isEligibleUser,
    subscribeToStreamNotification,
  ]);

  useEffect(() => {
    if (!isEligibleUser) return;

    return subscribe("chat.message.created", dispatchChatNotification);
  }, [dispatchChatNotification, isEligibleUser, subscribe]);

  return { permission, requestPermission };
}

