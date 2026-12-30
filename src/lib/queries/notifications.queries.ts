"use client";

import {
  InfiniteData,
  QueryKey,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useMemo } from "react";
import {
  LatestNotificationsResponse,
  NotificationListResponse,
  NotificationStatus,
} from "../models/notification";
import { NotificationService } from "../services/notification.service";
import { notificationKeys } from "./query-keys";

type NotificationsInfiniteData = InfiniteData<
  NotificationListResponse,
  string | undefined
>;

interface NotificationListFilter {
  query: string;
  status: NotificationStatus;
}

function getFilterStatusFromKey(key: QueryKey): NotificationStatus | null {
  const filters = key[2] as NotificationListFilter | undefined;
  return filters?.status ?? null;
}

export function useLatestNotificationsQuery(enabled = true) {
  const notificationService = useMemo(() => new NotificationService(), []);

  return useQuery({
    queryKey: notificationKeys.latest(),
    queryFn: () => notificationService.getLatestNotifications(),
    enabled,
  });
}

export function useNotificationsInfiniteQuery(
  query: string,
  status: NotificationStatus,
) {
  const notificationService = useMemo(() => new NotificationService(), []);

  return useInfiniteQuery({
    queryKey: notificationKeys.list({ query, status }),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      notificationService.getNotifications({
        cursor: pageParam,
        query,
        status,
      }),
    getNextPageParam: (lastPage) =>
      lastPage.hasMore && lastPage.nextCursor ? lastPage.nextCursor : undefined,
  });
}

export function useMarkNotificationAsReadMutation() {
  const queryClient = useQueryClient();
  const notificationService = useMemo(() => new NotificationService(), []);

  return useMutation({
    mutationFn: (notificationId: string) =>
      notificationService.markNotificationAsRead(notificationId),
    onMutate: async (notificationId) => {
      await queryClient.cancelQueries({ queryKey: notificationKeys.all });

      const previousLatest =
        queryClient.getQueryData<LatestNotificationsResponse>(
          notificationKeys.latest(),
        );
      const previousLists = queryClient.getQueriesData<NotificationsInfiniteData>(
        { queryKey: notificationKeys.lists() },
      );

      queryClient.setQueryData<LatestNotificationsResponse>(
        notificationKeys.latest(),
        (current) => {
          if (!current) return current;
          const notifications = current.notifications.map((item) =>
            item.id === notificationId ? { ...item, read: true } : item,
          );
          return {
            notifications,
            hasUnreadNotifications: notifications.some((item) => !item.read),
          };
        },
      );

      previousLists.forEach(([key, data]) => {
        if (!data) return;
        const status = getFilterStatusFromKey(key);
        const target = data.pages
          .flatMap((page) => page.notifications)
          .find((item) => item.id === notificationId);

        if (!target || target.read) return;

        queryClient.setQueryData<NotificationsInfiniteData>(key, {
          ...data,
          pages: data.pages.map((page) => ({
            ...page,
            notifications:
              status === "unread"
                ? page.notifications.filter(
                    (item) => item.id !== notificationId,
                  )
                : page.notifications.map((item) =>
                    item.id === notificationId ? { ...item, read: true } : item,
                  ),
            counts: {
              ...page.counts,
              unread: Math.max(0, page.counts.unread - 1),
              read: page.counts.read + 1,
            },
          })),
        });
      });

      return { previousLatest, previousLists };
    },
    onError: (_error, _notificationId, context) => {
      if (context?.previousLatest !== undefined) {
        queryClient.setQueryData(
          notificationKeys.latest(),
          context.previousLatest,
        );
      }

      context?.previousLists.forEach(([key, data]) => {
        queryClient.setQueryData(key, data);
      });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: notificationKeys.latest() });
    },
  });
}

export function useMarkAllNotificationsAsReadMutation() {
  const queryClient = useQueryClient();
  const notificationService = useMemo(() => new NotificationService(), []);

  return useMutation({
    mutationFn: () => notificationService.markAllNotificationsAsRead(),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: notificationKeys.all });

      const previousLatest =
        queryClient.getQueryData<LatestNotificationsResponse>(
          notificationKeys.latest(),
        );
      const previousLists = queryClient.getQueriesData<NotificationsInfiniteData>(
        { queryKey: notificationKeys.lists() },
      );

      queryClient.setQueryData<LatestNotificationsResponse>(
        notificationKeys.latest(),
        (current) => {
          if (!current) return current;
          return {
            notifications: current.notifications.map((item) => ({
              ...item,
              read: true,
            })),
            hasUnreadNotifications: false,
          };
        },
      );

      previousLists.forEach(([key, data]) => {
        if (!data) return;
        const status = getFilterStatusFromKey(key);

        queryClient.setQueryData<NotificationsInfiniteData>(key, {
          ...data,
          pages: data.pages.map((page) => ({
            ...page,
            notifications:
              status === "unread"
                ? []
                : page.notifications.map((item) => ({ ...item, read: true })),
            counts: {
              all: page.counts.all,
              unread: 0,
              read: page.counts.all,
            },
          })),
        });
      });

      return { previousLatest, previousLists };
    },
    onError: (_error, _variables, context) => {
      if (context?.previousLatest !== undefined) {
        queryClient.setQueryData(
          notificationKeys.latest(),
          context.previousLatest,
        );
      }

      context?.previousLists.forEach(([key, data]) => {
        queryClient.setQueryData(key, data);
      });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: notificationKeys.latest() });
    },
  });
}

export function useDeleteNotificationMutation() {
  const queryClient = useQueryClient();
  const notificationService = useMemo(() => new NotificationService(), []);

  return useMutation({
    mutationFn: (notificationId: string) =>
      notificationService.deleteNotification(notificationId),
    onMutate: async (notificationId) => {
      await queryClient.cancelQueries({ queryKey: notificationKeys.all });

      const previousLatest =
        queryClient.getQueryData<LatestNotificationsResponse>(
          notificationKeys.latest(),
        );
      const previousLists = queryClient.getQueriesData<NotificationsInfiniteData>(
        { queryKey: notificationKeys.lists() },
      );

      queryClient.setQueryData<LatestNotificationsResponse>(
        notificationKeys.latest(),
        (current) => {
          if (!current) return current;
          const notifications = current.notifications.filter(
            (item) => item.id !== notificationId,
          );
          return {
            notifications,
            hasUnreadNotifications: notifications.some((item) => !item.read),
          };
        },
      );

      previousLists.forEach(([key, data]) => {
        if (!data) return;
        const target = data.pages
          .flatMap((page) => page.notifications)
          .find((item) => item.id === notificationId);

        if (!target) return;

        queryClient.setQueryData<NotificationsInfiniteData>(key, {
          ...data,
          pages: data.pages.map((page) => ({
            ...page,
            notifications: page.notifications.filter(
              (item) => item.id !== notificationId,
            ),
            counts: {
              all: Math.max(0, page.counts.all - 1),
              unread: target.read
                ? page.counts.unread
                : Math.max(0, page.counts.unread - 1),
              read: target.read
                ? Math.max(0, page.counts.read - 1)
                : page.counts.read,
            },
          })),
        });
      });

      return { previousLatest, previousLists };
    },
    onError: (_error, _notificationId, context) => {
      if (context?.previousLatest !== undefined) {
        queryClient.setQueryData(
          notificationKeys.latest(),
          context.previousLatest,
        );
      }

      context?.previousLists.forEach(([key, data]) => {
        queryClient.setQueryData(key, data);
      });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: notificationKeys.latest() });
    },
  });
}

