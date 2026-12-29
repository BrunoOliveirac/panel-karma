"use client";

import { QueryClient, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect } from "react";
import { registerSessionCleanup } from "../client/session";
import {
  LatestNotificationsResponse,
  Notification,
} from "../models/notification";
import { notificationKeys } from "../queries/query-keys";
import { NotificationService } from "../services/notification.service";
import { useCurrentUser } from "./use-auth";

export type StreamNotificationPayload = {
  notification: Notification | null;
  fetchLatest: () => Promise<LatestNotificationsResponse>;
};

const notificationService = new NotificationService();
const streamListeners = new Set<(payload: StreamNotificationPayload) => void>();

let eventSource: EventSource | null = null;
let activeQueryClient: QueryClient | null = null;
let activeConsumers = 0;

function parseStreamedNotification(data: string): Notification | null {
  if (!data?.trim()) return null;

  try {
    const parsed = JSON.parse(data) as unknown;
    if (!parsed || typeof parsed !== "object") return null;

    const candidate = parsed as Record<string, unknown>;

    const notification = [
      candidate,
      candidate.notification,
      candidate.data,
    ].find(
      (value) =>
        !!value &&
        typeof value === "object" &&
        "id" in value &&
        "code" in value,
    );

    return (notification as Notification) ?? null;
  } catch {
    return null;
  }
}

function fetchLatestThroughCache(): Promise<LatestNotificationsResponse> {
  if (activeQueryClient) {
    return activeQueryClient.fetchQuery({
      queryKey: notificationKeys.latest(),
      queryFn: () => notificationService.getLatestNotifications(),
    });
  }

  return notificationService.getLatestNotifications();
}

function handleStreamEvent(event: MessageEvent<string>) {
  const notification = parseStreamedNotification(event.data);

  if (activeQueryClient) {
    void activeQueryClient.invalidateQueries({
      queryKey: notificationKeys.latest(),
    });
  }

  streamListeners.forEach((listener) =>
    listener({
      notification,
      fetchLatest: fetchLatestThroughCache,
    }),
  );
}

function subscribeToStreamNotification(
  listener: (payload: StreamNotificationPayload) => void,
) {
  streamListeners.add(listener);
  return () => {
    streamListeners.delete(listener);
  };
}

function startNotificationStream(queryClient: QueryClient) {
  activeQueryClient = queryClient;
  if (eventSource) return;

  eventSource = new EventSource("/api/notifications/stream");
  eventSource.onmessage = handleStreamEvent;
  eventSource.addEventListener("notification", handleStreamEvent);
}

function acquireNotificationStream(queryClient: QueryClient) {
  activeConsumers += 1;
  startNotificationStream(queryClient);
}

function releaseNotificationStream() {
  activeConsumers = Math.max(0, activeConsumers - 1);
  if (activeConsumers === 0) {
    stopNotificationSession();
  }
}

export function stopNotificationSession() {
  eventSource?.close();
  eventSource = null;
  activeQueryClient = null;
  activeConsumers = 0;
}

registerSessionCleanup(stopNotificationSession);

/**
 * Keep a single notifications SSE connection for the session and sync incoming
 * events directly with React Query.
 */
export function useNotificationStream() {
  const user = useCurrentUser();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!user) {
      stopNotificationSession();
      return;
    }

    acquireNotificationStream(queryClient);
    return () => {
      releaseNotificationStream();
    };
  }, [queryClient, user]);

  const refreshNotifications = useCallback(() => {
    void queryClient.invalidateQueries({
      queryKey: notificationKeys.latest(),
    });
  }, [queryClient]);

  return {
    refreshNotifications,
    subscribeToStreamNotification,
  };
}
