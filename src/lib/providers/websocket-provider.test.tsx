import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import React from "react";
import {
  registerQueryClient,
  registerSessionExpiredListener,
  resetUnauthorizedSession,
} from "../client/session";
import { ChatMessageKindEnum } from "../enums/chat-message-kind.enum";
import { ChatStatusEnum } from "../enums/chat-status.enum";
import { ChatTypeEnum } from "../enums/chat-type.enum";
import { UserTypeEnum } from "../enums/user-type.enum";
import { setMockLoggedUser } from "../mocks/logged-user.mock";
import { chatKeys } from "../queries/query-keys";
import { useChatStore } from "../store/use-chat-store";
import { useWebSocket, WebSocketProvider } from "./websocket-provider";

const getUnreadCountMock = jest.fn();
const markAsReadMock = jest.fn();

jest.mock("../services/chat.service", () => ({
  chatService: {
    getUnreadCount: (...args: unknown[]) => getUnreadCountMock(...args),
    markAsRead: (...args: unknown[]) => markAsReadMock(...args),
  },
}));

class MockWebSocket {
  static OPEN = 1;
  static CLOSED = 3;
  static instances: MockWebSocket[] = [];

  url: string;
  readyState = MockWebSocket.OPEN;
  onopen: (() => void) | null = null;
  onmessage: ((event: MessageEvent<string>) => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;
  send = jest.fn();
  close = jest.fn(() => {
    this.readyState = MockWebSocket.CLOSED;
  });

  constructor(url: string) {
    this.url = url;
    MockWebSocket.instances.push(this);
  }

  emitOpen() {
    this.readyState = MockWebSocket.OPEN;
    this.onopen?.();
  }

  emitMessage(payload: unknown) {
    this.onmessage?.({
      data: JSON.stringify(payload),
    } as MessageEvent<string>);
  }
}

const baseUser = {
  id: "u1",
  name: "Bruno",
  email: "bruno@email.com",
  type: UserTypeEnum.USER,
  active: true,
  createdAt: "2026-08-01T10:00:00.000Z",
};

describe("WebSocketProvider", () => {
  const originalWebSocket = global.WebSocket;
  const originalFetch = global.fetch;
  let queryClient: QueryClient;

  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(
      QueryClientProvider,
      { client: queryClient },
      React.createElement(WebSocketProvider, null, children),
    );

  beforeEach(() => {
    jest.clearAllMocks();
    resetUnauthorizedSession();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    MockWebSocket.instances = [];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    global.WebSocket = MockWebSocket as any;
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ticket: "ws-ticket-123" }),
    }) as unknown as typeof fetch;

    getUnreadCountMock.mockResolvedValue(2);
    markAsReadMock.mockResolvedValue(0);
    useChatStore.getState().reset();
    setMockLoggedUser(baseUser);
  });

  afterEach(() => {
    cleanup();
    resetUnauthorizedSession();
    global.WebSocket = originalWebSocket;
    global.fetch = originalFetch;
  });

  it("connects with a WS ticket, hydrates unread count in React Query, and dispatches subscribed chat events", async () => {
    const handler = jest.fn();
    const { result } = renderHook(() => useWebSocket(), { wrapper });

    await waitFor(() => {
      expect(MockWebSocket.instances).toHaveLength(1);
    });

    const socket = MockWebSocket.instances[0];
    expect(socket.url).toContain("/ws?ticket=ws-ticket-123");

    act(() => {
      socket.emitOpen();
    });

    await waitFor(() => {
      expect(result.current.status).toBe("connected");
      expect(queryClient.getQueryData(chatKeys.unreadCount())).toBe(2);
    });

    let unsubscribe: (() => void) | undefined;

    act(() => {
      unsubscribe = result.current.subscribe("chat.message.created", handler);
    });

    const messageEvent = {
      chatId: "chat-1",
      unreadChatsCount: 3,
      chat: {
        id: "chat-1",
        type: ChatTypeEnum.DIRECT,
        status: ChatStatusEnum.OPEN,
        otherUserId: "u2",
        otherUserName: "Maria",
        unreadCount: 1,
        canSend: true,
        createdAt: "2026-08-28T10:00:00.000Z",
      },
      message: {
        id: "msg-1",
        chatId: "chat-1",
        senderId: "u2",
        senderName: "Maria",
        kind: ChatMessageKindEnum.TEXT,
        text: "Oi!",
        createdAt: "2026-08-28T10:01:00.000Z",
      },
    };

    act(() => {
      socket.emitMessage({
        type: "chat.message.created",
        payload: messageEvent,
        timestamp: "2026-08-28T10:01:00.000Z",
      });
    });

    expect(handler).toHaveBeenCalledWith(
      messageEvent,
      expect.objectContaining({ type: "chat.message.created" }),
    );
    expect(queryClient.getQueryData(chatKeys.unreadCount())).toBe(3);

    act(() => {
      unsubscribe?.();
    });
  });

  it("sends chat.read automatically over WS when a message arrives for the active chat", async () => {
    useChatStore.getState().setActiveChatId("chat-1");
    renderHook(() => useWebSocket(), { wrapper });

    await waitFor(() => {
      expect(MockWebSocket.instances).toHaveLength(1);
    });

    const socket = MockWebSocket.instances[0];

    act(() => {
      socket.emitOpen();
      socket.emitMessage({
        type: "chat.message.created",
        payload: {
          chatId: "chat-1",
          unreadChatsCount: 1,
          chat: {
            id: "chat-1",
            type: ChatTypeEnum.DIRECT,
            status: ChatStatusEnum.OPEN,
            unreadCount: 1,
            canSend: true,
            createdAt: "2026-08-28T10:00:00.000Z",
          },
          message: {
            id: "msg-2",
            chatId: "chat-1",
            senderId: "u2",
            kind: ChatMessageKindEnum.TEXT,
            text: "Chegou!",
            createdAt: "2026-08-28T10:01:00.000Z",
          },
        },
        timestamp: "2026-08-28T10:01:00.000Z",
      });
    });

    expect(socket.send).toHaveBeenCalledWith(
      expect.stringContaining('"type":"chat.read"'),
    );
    expect(socket.send).toHaveBeenCalledWith(
      expect.stringContaining('"chatId":"chat-1"'),
    );
  });

  it("resets chat store and does not fetch unread count for ADMIN users", async () => {
    useChatStore.getState().setActiveChatId("chat-1");
    setMockLoggedUser({
      ...baseUser,
      type: UserTypeEnum.ADMIN,
    });

    renderHook(() => useWebSocket(), { wrapper });

    await waitFor(() => {
      expect(useChatStore.getState().activeChatId).toBeNull();
    });

    expect(getUnreadCountMock).not.toHaveBeenCalled();
  });

  it("stops reconnecting and triggers session expiration when /ws/ticket returns 401", async () => {
    jest.useFakeTimers();
    const sessionExpiredListener = jest.fn();
    const clearSpy = jest.spyOn(queryClient, "clear");
    const unregisterClient = registerQueryClient(queryClient);
    const unregister = registerSessionExpiredListener(sessionExpiredListener);

    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 401 })
      .mockResolvedValue({ ok: true });
    global.fetch = fetchMock as unknown as typeof fetch;

    const { result } = renderHook(() => useWebSocket(), { wrapper });

    await waitFor(() => {
      expect(sessionExpiredListener).toHaveBeenCalledTimes(1);
    });

    expect(result.current.status).toBe("disconnected");
    expect(clearSpy).toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledWith("/api/logout", {
      method: "POST",
      credentials: "include",
    });

    await act(async () => {
      jest.advanceTimersByTime(60_000);
    });

    // Only the initial /ws/ticket call and the single /api/logout call should have been made
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(MockWebSocket.instances).toHaveLength(0);

    unregister();
    unregisterClient();
    jest.useRealTimers();
  });

  it("stops reconnecting without logging out when /ws/ticket returns 403", async () => {
    jest.useFakeTimers();
    const sessionExpiredListener = jest.fn();
    const unregister = registerSessionExpiredListener(sessionExpiredListener);

    const fetchMock = jest.fn().mockResolvedValue({ ok: false, status: 403 });
    global.fetch = fetchMock as unknown as typeof fetch;

    const { result } = renderHook(() => useWebSocket(), { wrapper });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(result.current.status).toBe("disconnected");
    });

    await act(async () => {
      jest.advanceTimersByTime(60_000);
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(sessionExpiredListener).not.toHaveBeenCalled();
    expect(MockWebSocket.instances).toHaveLength(0);

    unregister();
    jest.useRealTimers();
  });
});
