import {
  InfiniteData,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import {
  LatestNotificationsResponse,
  Notification,
  NotificationListResponse,
} from "../models/notification";
import { useMarkNotificationAsReadMutation } from "./notifications.queries";
import { notificationKeys } from "./query-keys";

const markNotificationAsReadMock = jest.fn();

jest.mock("../services/notification.service", () => ({
  NotificationService: jest.fn().mockImplementation(() => ({
    markNotificationAsRead: (...args: unknown[]) =>
      markNotificationAsReadMock(...args),
  })),
}));

const sampleNotification = {
  id: "n1",
  code: "ticket_accepted",
  type: "ticket",
  read: false,
  active: true,
  createdAt: "2026-08-28T10:00:00.000Z",
} as Notification;

describe("useMarkNotificationAsReadMutation", () => {
  let queryClient: QueryClient;

  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client: queryClient }, children);

  beforeEach(() => {
    jest.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    queryClient.setQueryData<LatestNotificationsResponse>(
      notificationKeys.latest(),
      {
        notifications: [sampleNotification],
        hasUnreadNotifications: true,
      },
    );

    queryClient.setQueryData<InfiniteData<NotificationListResponse, number>>(
      notificationKeys.list({ query: "", status: "all" }),
      {
        pages: [
          {
            notifications: [sampleNotification],
            hasMore: false,
            counts: { all: 1, unread: 1, read: 0 },
          },
        ],
        pageParams: [1],
      },
    );
  });

  it("optimistically marks a notification as read in latest and list caches, and rolls back on error", async () => {
    let rejectMutation!: (error: Error) => void;
    markNotificationAsReadMock.mockImplementationOnce(
      () =>
        new Promise((_resolve, reject) => {
          rejectMutation = reject;
        }),
    );

    const { result } = renderHook(() => useMarkNotificationAsReadMutation(), {
      wrapper,
    });

    let mutationPromise!: Promise<void>;
    act(() => {
      mutationPromise = result.current
        .mutateAsync("n1")
        .catch(() => undefined);
    });

    await waitFor(() => {
      const latest = queryClient.getQueryData<LatestNotificationsResponse>(
        notificationKeys.latest(),
      );
      expect(latest?.hasUnreadNotifications).toBe(false);
      expect(latest?.notifications[0].read).toBe(true);

      const list = queryClient.getQueryData<
        InfiniteData<NotificationListResponse, number>
      >(notificationKeys.list({ query: "", status: "all" }));
      expect(list?.pages[0].counts).toEqual({ all: 1, unread: 0, read: 1 });
      expect(list?.pages[0].notifications[0].read).toBe(true);
    });

    await act(async () => {
      rejectMutation(new Error("boom"));
      await mutationPromise;
    });

    const rolledBackLatest =
      queryClient.getQueryData<LatestNotificationsResponse>(
        notificationKeys.latest(),
      );
    expect(rolledBackLatest?.hasUnreadNotifications).toBe(true);
    expect(rolledBackLatest?.notifications[0].read).toBe(false);

    const rolledBackList = queryClient.getQueryData<
      InfiniteData<NotificationListResponse, number>
    >(notificationKeys.list({ query: "", status: "all" }));
    expect(rolledBackList?.pages[0].counts).toEqual({
      all: 1,
      unread: 1,
      read: 0,
    });
    expect(rolledBackList?.pages[0].notifications[0].read).toBe(false);
  });
});

