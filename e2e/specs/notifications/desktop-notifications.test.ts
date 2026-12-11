import type { Page, WebSocketRoute } from "@playwright/test";
import { expect, test } from "../../fixtures/auth.fixture";

type CapturedNotification = {
  title: string;
  options?: NotificationOptions;
};

declare global {
  interface Window {
    __capturedNotifications?: CapturedNotification[];
    __notificationPermissionRequests?: number;
    __triggerNotificationClick?: (index: number) => void;
  }
}

async function installNotificationMock(
  page: Page,
  initialPermission: NotificationPermission = "granted",
) {
  await page.addInitScript((permission: NotificationPermission) => {
    const captured: CapturedNotification[] = [];
    const handlers: Array<(() => void) | null> = [];

    window.__capturedNotifications = captured;
    window.__notificationPermissionRequests = 0;
    window.__triggerNotificationClick = (index: number) => {
      handlers[index]?.();
    };

    class MockNotification {
      static permission: NotificationPermission;

      static async requestPermission(): Promise<NotificationPermission> {
        window.__notificationPermissionRequests =
          (window.__notificationPermissionRequests ?? 0) + 1;
        MockNotification.permission = "granted";
        return "granted";
      }

      title: string;
      options?: NotificationOptions;
      private _onclick: (() => void) | null = null;
      private _index: number;

      constructor(title: string, options?: NotificationOptions) {
        this.title = title;
        this.options = options;
        this._index = captured.length;
        captured.push({ title, options });
        handlers.push(null);
      }

      set onclick(fn: (() => void) | null) {
        this._onclick = fn;
        handlers[this._index] = fn;
      }

      get onclick() {
        return this._onclick;
      }

      close() {}
    }

    MockNotification.permission = permission;

    Object.defineProperty(window, "Notification", {
      configurable: true,
      writable: true,
      value: MockNotification,
    });
  }, initialPermission);
}

test("Should request browser notification permission when clicking the bell", async ({
  userPage,
}) => {
  await installNotificationMock(userPage, "default");
  await userPage.goto("/home");

  const bell = userPage.getByTestId("user-notification-bell");
  await expect(bell).toBeVisible({ timeout: 15_000 });
  await bell.click();

  await expect
    .poll(() =>
      userPage.evaluate(() => window.__notificationPermissionRequests ?? 0),
    )
    .toBe(1);
});

test("Should dispatch a system notification when an SSE notification arrives and open notifications on click", async ({
  userPage,
}) => {
  const sseNotification = {
    id: "sse-notif-1",
    active: true,
    createdAt: "2026-08-28T10:00:00.000Z",
    code: "ticket_accepted",
    type: "ticket",
    read: false,
    referenceId: "ticket-1",
    referenceLabel: "Printer issue",
    actor: {
      id: "support-1",
      name: "Ana Support",
      email: "ana@email.com",
      type: "SUPPORT",
      active: true,
      createdAt: "2026-08-01T10:00:00.000Z",
    },
    user: {
      id: "user-1",
      name: "User 01",
      email: "user01@email.com",
      type: "USER",
      active: true,
      createdAt: "2026-08-01T10:00:00.000Z",
    },
  };

  await installNotificationMock(userPage, "granted");

  await userPage.route("**/api/notifications/stream", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "text/event-stream",
      headers: {
        "cache-control": "no-cache",
        connection: "keep-alive",
      },
      body: `event: notification\ndata: ${JSON.stringify(sseNotification)}\n\n`,
    });
  });

  await userPage.goto("/home");
  await expect(userPage.getByTestId("user-notification-bell")).toBeVisible({
    timeout: 15_000,
  });

  await expect
    .poll(() =>
      userPage.evaluate(() => window.__capturedNotifications ?? []),
    )
    .toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          options: expect.objectContaining({
            tag: "system-notification-sse-notif-1",
            icon: "/images/logo-icon.svg",
          }),
        }),
      ]),
    );

  const captured = await userPage.evaluate(
    () => window.__capturedNotifications ?? [],
  );
  const index = captured.findIndex(
    (item) => item.options?.tag === "system-notification-sse-notif-1",
  );

  expect(captured[index]?.options?.body).toContain("Printer issue");
  expect(captured[index]?.options?.body).toContain("Ana Support");

  await userPage.evaluate(
    (idx) => window.__triggerNotificationClick?.(idx),
    index,
  );

  await userPage.waitForURL("/notifications");
});

test("Should dispatch a system notification and update unread badge when a chat message arrives over WebSocket", async ({
  userPage,
}) => {
  let activeWs: WebSocketRoute | null = null;

  await installNotificationMock(userPage, "granted");

  await userPage.route("**/api/backend/ws/ticket", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ticket: "e2e-ws-ticket" }),
    });
  });

  await userPage.routeWebSocket(/\/ws\?ticket=e2e-ws-ticket/, (ws) => {
    activeWs = ws;
  });

  await userPage.goto("/home");
  await expect(userPage.getByTestId("user-notification-bell")).toBeVisible({
    timeout: 15_000,
  });

  await expect.poll(() => Boolean(activeWs), { timeout: 10_000 }).toBe(true);

  const incomingChatEvent = {
    type: "chat.message.created",
    timestamp: "2026-08-28T10:05:00.000Z",
    payload: {
      chatId: "chat-e2e-1",
      unreadChatsCount: 2,
      chat: {
        id: "chat-e2e-1",
        type: "DIRECT",
        status: "OPEN",
        otherUserId: "member-99",
        otherUserName: "Carla Member",
        otherUserAvatar: "https://example.com/carla.png",
        unreadCount: 1,
        canSend: true,
        createdAt: "2026-08-28T10:00:00.000Z",
      },
      message: {
        id: "msg-e2e-1",
        chatId: "chat-e2e-1",
        senderId: "member-99",
        senderName: "Carla Member",
        senderAvatar: "https://example.com/carla.png",
        kind: "IMAGE",
        image: "https://example.com/photo.png",
        text: "Veja o anexo",
        createdAt: "2026-08-28T10:05:00.000Z",
      },
    },
  };

  activeWs!.send(JSON.stringify(incomingChatEvent));

  await expect(userPage.getByTestId("chat-unread-badge")).toHaveText("2");

  await expect
    .poll(() =>
      userPage.evaluate(() => window.__capturedNotifications ?? []),
    )
    .toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          title: "Carla Member",
          options: expect.objectContaining({
            body: "📷 Veja o anexo",
            icon: "https://example.com/carla.png",
            tag: "chat-message-msg-e2e-1",
          }),
        }),
      ]),
    );

  const captured = await userPage.evaluate(
    () => window.__capturedNotifications ?? [],
  );
  const index = captured.findIndex(
    (item) => item.options?.tag === "chat-message-msg-e2e-1",
  );

  await userPage.evaluate(
    (idx) => window.__triggerNotificationClick?.(idx),
    index,
  );

  await expect(userPage).toHaveURL(/\/chat(\?directUserId=member-99)?/);
});

test("Should suppress chat desktop notification while viewing the active chat in a focused tab", async ({
  userPage,
}) => {
  let activeWs: WebSocketRoute | null = null;

  const mockedChat = {
    id: "chat-active-1",
    type: "DIRECT",
    status: "OPEN",
    otherUserId: "member-42",
    otherUserName: "Lucas Member",
    otherUserEmail: "lucas@email.com",
    unreadCount: 0,
    canSend: true,
    createdAt: "2026-08-28T10:00:00.000Z",
  };

  await installNotificationMock(userPage, "granted");

  await userPage.route("**/api/backend/chats?**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([mockedChat]),
    });
  });

  await userPage.route("**/api/backend/chats/chat-active-1/messages?**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ items: [], hasMore: false }),
    });
  });

  await userPage.route("**/api/backend/ws/ticket", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ticket: "e2e-ws-chat" }),
    });
  });

  await userPage.routeWebSocket(/\/ws\?ticket=e2e-ws-chat/, (ws) => {
    activeWs = ws;
  });

  await userPage.goto("/chat");
  await expect(userPage.getByTestId("chat-item-chat-active-1")).toBeVisible({
    timeout: 15_000,
  });
  await userPage.getByTestId("chat-item-chat-active-1").click();
  await expect(userPage.getByTestId("chat-message-input")).toBeVisible();
  await expect(userPage.getByTestId("spinner")).toBeHidden();

  await expect.poll(() => Boolean(activeWs), { timeout: 10_000 }).toBe(true);

  activeWs!.send(
    JSON.stringify({
      type: "chat.message.created",
      timestamp: "2026-08-28T10:06:00.000Z",
      payload: {
        chatId: "chat-active-1",
        unreadChatsCount: 1,
        chat: mockedChat,
        message: {
          id: "msg-active-1",
          chatId: "chat-active-1",
          senderId: "member-42",
          senderName: "Lucas Member",
          kind: "TEXT",
          text: "Mensagem no chat aberto",
          createdAt: "2026-08-28T10:06:00.000Z",
        },
      },
    }),
  );

  await expect(userPage.getByText("Mensagem no chat aberto")).toBeVisible();

  const captured = await userPage.evaluate(
    () => window.__capturedNotifications ?? [],
  );

  expect(
    captured.some((item) => item.options?.tag === "chat-message-msg-active-1"),
  ).toBe(false);
});

test("Should not render notification bell for admin users", async ({
  adminPage,
}) => {
  await adminPage.goto("/dashboard");
  await expect(adminPage.getByTestId("user-notification-bell")).toHaveCount(0);
});

