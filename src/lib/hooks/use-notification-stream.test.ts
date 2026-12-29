import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { runSessionCleanups } from "@/lib/client/session";
import {
  clearMockLoggedUser,
  setMockLoggedUser,
} from "@/lib/mocks/logged-user.mock";
import {
  LatestNotificationsResponse,
  Notification,
} from "@/lib/models/notification";
import { notificationKeys } from "@/lib/queries/query-keys";
import {
  stopNotificationSession,
  useNotificationStream,
} from "./use-notification-stream";

const getLatestNotificationsMock = jest.fn();

jest.mock("@/lib/services/notification.service", () => ({
  NotificationService: jest.fn().mockImplementation(() => ({
    getLatestNotifications: (...args: unknown[]) =>
      getLatestNotificationsMock(...args),
  })),
}));

class MockEventSource {
  static instances: MockEventSource[] = [];
  url: string;
  onmessage: ((event: MessageEvent<string>) => void) | null = null;
  listeners = new Map<string, Array<(event: MessageEvent<string>) => void>>();
  close = jest.fn();

  constructor(url: string) {
    this.url = url;
    MockEventSource.instances.push(this);
  }

  addEventListener(
    type: string,
    handler: (event: MessageEvent<string>) => void,
  ) {
    const handlers = this.listeners.get(type) ?? [];
    handlers.push(handler);
    this.listeners.set(type, handlers);
  }

  emit(type: string, data: string) {
    const event = { data } as MessageEvent<string>;
    if (type === "message") this.onmessage?.(event);
    this.listeners.get(type)?.forEach((handler) => handler(event));
  }
}

const notification = {
  id: "n1",
  code: "linked_by_user",
  type: "user",
  read: false,
} as Notification;

const latest: LatestNotificationsResponse = {
  notifications: [notification],
  hasUnreadNotifications: true,
};

describe("useNotificationStream", () => {
  const originalEventSource = global.EventSource;
  let queryClient: QueryClient;

  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client: queryClient }, children);

  beforeEach(() => {
    stopNotificationSession();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    MockEventSource.instances = [];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    global.EventSource = MockEventSource as any;
    getLatestNotificationsMock.mockResolvedValue(latest);
    setMockLoggedUser();
  });

  afterEach(() => {
    stopNotificationSession();
    cleanup();
    global.EventSource = originalEventSource;
  });

  it("starts a single notification stream for a logged user and closes on session cleanup", () => {
    renderHook(() => useNotificationStream(), { wrapper });
    renderHook(() => useNotificationStream(), { wrapper });

    expect(MockEventSource.instances).toHaveLength(1);
    expect(MockEventSource.instances[0]?.url).toBe("/api/notifications/stream");

    act(() => {
      runSessionCleanups();
      clearMockLoggedUser();
    });

    expect(MockEventSource.instances[0]?.close).toHaveBeenCalled();
  });

  it("invalidates latest notifications query and notifies subscribers with a parsed notification", async () => {
    const invalidateSpy = jest.spyOn(queryClient, "invalidateQueries");
    const { result } = renderHook(() => useNotificationStream(), { wrapper });
    const listener = jest.fn();

    act(() => {
      result.current.subscribeToStreamNotification(listener);
    });

    act(() => {
      MockEventSource.instances[0].emit(
        "notification",
        JSON.stringify({ id: "n2", code: "system" }),
      );
    });

    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: notificationKeys.latest(),
      });
      expect(listener).toHaveBeenCalledWith(
        expect.objectContaining({
          notification: expect.objectContaining({ id: "n2", code: "system" }),
          fetchLatest: expect.any(Function),
        }),
      );
    });
  });

  it("passes null notification for invalid streamed payloads", async () => {
    const { result } = renderHook(() => useNotificationStream(), { wrapper });
    const listener = jest.fn();

    act(() => {
      result.current.subscribeToStreamNotification(listener);
    });

    act(() => {
      MockEventSource.instances[0].emit("notification", "not-json");
    });

    await waitFor(() => {
      expect(listener).toHaveBeenCalledWith(
        expect.objectContaining({ notification: null }),
      );
    });
  });

  it("parses wrapped notification payloads and default message events", async () => {
    const { result } = renderHook(() => useNotificationStream(), { wrapper });
    const listener = jest.fn();
    let unsubscribe: (() => void) | undefined;

    act(() => {
      unsubscribe = result.current.subscribeToStreamNotification(listener);
    });

    act(() => {
      MockEventSource.instances[0].emit(
        "message",
        JSON.stringify({
          notification: { id: "n3", code: "ticket_accepted" },
        }),
      );
    });

    await waitFor(() => {
      expect(listener).toHaveBeenCalledWith(
        expect.objectContaining({
          notification: expect.objectContaining({
            id: "n3",
            code: "ticket_accepted",
          }),
        }),
      );
    });

    listener.mockClear();

    act(() => {
      unsubscribe?.();
      MockEventSource.instances[0].emit(
        "notification",
        JSON.stringify({ data: { id: "n4", code: "ticket_resolved" } }),
      );
    });

    expect(listener).not.toHaveBeenCalled();
  });

  it("closes the notification stream only after the last consumer unmounts", () => {
    const first = renderHook(() => useNotificationStream(), { wrapper });
    const second = renderHook(() => useNotificationStream(), { wrapper });
    const source = MockEventSource.instances[0];

    first.unmount();
    expect(source.close).not.toHaveBeenCalled();

    second.unmount();
    expect(source.close).toHaveBeenCalledTimes(1);
  });
});
