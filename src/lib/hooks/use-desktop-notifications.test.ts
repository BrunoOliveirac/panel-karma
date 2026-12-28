import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { ChatMessageKindEnum } from "../enums/chat-message-kind.enum";
import { ChatStatusEnum } from "../enums/chat-status.enum";
import { ChatTypeEnum } from "../enums/chat-type.enum";
import { UserTypeEnum } from "../enums/user-type.enum";
import { Notification } from "../models/notification";
import { setMockLoggedUser } from "../mocks/logged-user.mock";
import { useChatStore } from "../store/use-chat-store";
import { ChatMessageCreatedEvent } from "../ws/ws-types";
import { useDesktopNotifications } from "./use-desktop-notifications";
import { StreamNotificationPayload } from "./use-notification-stream";

const pushMock = jest.fn();
const notifyMock = jest.fn();
const requestPermissionMock = jest.fn();

let streamHandler: ((payload: StreamNotificationPayload) => void) | null = null;
let chatMessageHandler: ((event: ChatMessageCreatedEvent) => void) | null =
  null;

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
}));

jest.mock("next-intl", () => ({
  useTranslations: (namespace: string) => {
    const fn = (key: string) => {
      if (namespace === "notifications" && key === "notifications") {
        return "Notificações";
      }
      if (namespace === "chat" && key === "media_image") return "Imagem";
      if (namespace === "chat" && key === "media_audio") return "Áudio";
      if (namespace === "chat" && key === "unknown_user") {
        return "Usuário desconhecido";
      }
      return key;
    };

    fn.markup = (
      key: string,
      values?: Record<string, string | ((chunks: string) => string)>,
    ) => {
      if (key === "ticket_accepted") {
        return `Seu atendimento ${values?.ticket} foi aceito por ${values?.name}.`;
      }
      return key;
    };

    return fn;
  },
}));

jest.mock("./use-notification-stream", () => ({
  useNotificationStream: () => ({
    subscribeToStreamNotification: (
      listener: (payload: StreamNotificationPayload) => void,
    ) => {
      streamHandler = listener;
      return () => {
        streamHandler = null;
      };
    },
  }),
}));

jest.mock("../providers/websocket-provider", () => ({
  useWebSocket: () => ({
    subscribe: (
      type: string,
      handler: (event: ChatMessageCreatedEvent) => void,
    ) => {
      if (type === "chat.message.created") {
        chatMessageHandler = handler;
      }
      return () => {
        if (type === "chat.message.created") {
          chatMessageHandler = null;
        }
      };
    },
  }),
}));

jest.mock("./use-system-notification", () => ({
  useSystemNotification: () => ({
    permission: "granted",
    requestPermission: requestPermissionMock,
    notify: notifyMock,
  }),
}));

const baseUser = {
  id: "u1",
  name: "Bruno",
  email: "bruno@email.com",
  type: UserTypeEnum.MEMBER,
  active: true,
  createdAt: "2026-08-01T10:00:00.000Z",
};

const sampleNotification: Notification = {
  id: "notif-1",
  active: true,
  createdAt: "2026-08-28T10:00:00.000Z",
  user: baseUser,
  actor: {
    ...baseUser,
    id: "s1",
    name: "Suporte Ana",
    type: UserTypeEnum.SUPPORT,
  },
  code: "ticket_accepted",
  type: "ticket",
  read: false,
  referenceId: "ticket-1",
  referenceLabel: "Erro no login",
};

function buildChatEvent(
  overrides: Partial<ChatMessageCreatedEvent["message"]> = {},
  chatOverrides: Partial<ChatMessageCreatedEvent["chat"]> = {},
): ChatMessageCreatedEvent {
  return {
    chatId: chatOverrides.id ?? "chat-1",
    unreadChatsCount: 1,
    chat: {
      id: "chat-1",
      type: ChatTypeEnum.DIRECT,
      status: ChatStatusEnum.OPEN,
      otherUserId: "u2",
      otherUserName: "Carla",
      otherUserAvatar: "https://example.com/carla.png",
      unreadCount: 1,
      canSend: true,
      createdAt: "2026-08-28T10:00:00.000Z",
      ...chatOverrides,
    },
    message: {
      id: "msg-1",
      chatId: "chat-1",
      senderId: "u2",
      senderName: "Carla",
      senderAvatar: "https://example.com/carla.png",
      kind: ChatMessageKindEnum.TEXT,
      text: "Oi, consegue ver isso?",
      createdAt: "2026-08-28T10:01:00.000Z",
      ...overrides,
    },
  };
}

describe("useDesktopNotifications", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    streamHandler = null;
    chatMessageHandler = null;
    setMockLoggedUser(baseUser);
    useChatStore.getState().reset();
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      value: "visible",
    });
    jest.spyOn(document, "hasFocus").mockReturnValue(true);
  });

  afterEach(() => {
    cleanup();
  });

  it("dispatches a desktop notification when an SSE notification arrives", () => {
    renderHook(() => useDesktopNotifications());

    act(() => {
      streamHandler?.({
        notification: sampleNotification,
        fetchLatest: () =>
          Promise.resolve({
            notifications: [sampleNotification],
            hasUnreadNotifications: true,
          }),
      });
    });

    expect(notifyMock).toHaveBeenCalledWith(
      "Notificações",
      {
        body: "Seu atendimento Erro no login foi aceito por Suporte Ana.",
        icon: "/images/logo-icon.svg",
        tag: "system-notification-notif-1",
      },
      expect.any(Function),
    );

    const onClick = notifyMock.mock.calls[0][2] as () => void;
    onClick();
    expect(pushMock).toHaveBeenCalledWith("/notifications");
  });

  it("falls back to latestPromise when SSE event has no inline notification payload", async () => {
    renderHook(() => useDesktopNotifications());

    act(() => {
      streamHandler?.({
        notification: null,
        fetchLatest: () =>
          Promise.resolve({
            notifications: [sampleNotification],
            hasUnreadNotifications: true,
          }),
      });
    });

    await waitFor(() => {
      expect(notifyMock).toHaveBeenCalledTimes(1);
    });
  });

  it("dispatches a WhatsApp-style desktop notification for incoming chat messages", () => {
    renderHook(() => useDesktopNotifications());

    act(() => {
      chatMessageHandler?.(
        buildChatEvent({
          kind: ChatMessageKindEnum.IMAGE,
          image: "https://example.com/img.png",
          text: "Olha o print",
        }),
      );
    });

    expect(notifyMock).toHaveBeenCalledWith(
      "Carla",
      {
        body: "📷 Olha o print",
        icon: "https://example.com/carla.png",
        tag: "chat-message-msg-1",
      },
      expect.any(Function),
    );

    const onClick = notifyMock.mock.calls[0][2] as () => void;
    onClick();
    expect(pushMock).toHaveBeenCalledWith("/chat?directUserId=u2");
  });

  it("skips desktop notifications for messages sent by the current user or system messages", () => {
    renderHook(() => useDesktopNotifications());

    act(() => {
      chatMessageHandler?.(buildChatEvent({ id: "msg-self", senderId: "u1" }));
      chatMessageHandler?.(
        buildChatEvent({
          id: "msg-sys",
          kind: ChatMessageKindEnum.SYSTEM,
          text: "Chat closed",
        }),
      );
    });

    expect(notifyMock).not.toHaveBeenCalled();
  });

  it("suppresses chat desktop notification when the user is viewing that chat in a focused tab, but notifies when tab is hidden", () => {
    useChatStore.getState().setActiveChatId("chat-1");
    renderHook(() => useDesktopNotifications());

    act(() => {
      chatMessageHandler?.(buildChatEvent({ id: "msg-focused" }));
    });
    expect(notifyMock).not.toHaveBeenCalled();

    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      value: "hidden",
    });

    act(() => {
      chatMessageHandler?.(
        buildChatEvent({
          id: "msg-hidden",
          kind: ChatMessageKindEnum.AUDIO,
          audio: "https://example.com/audio.webm",
          text: null,
        }),
      );
    });

    expect(notifyMock).toHaveBeenCalledWith(
      "Carla",
      {
        body: "🎤 Áudio",
        icon: "https://example.com/carla.png",
        tag: "chat-message-msg-hidden",
      },
      expect.any(Function),
    );
  });

  it("does not subscribe for ADMIN users", () => {
    setMockLoggedUser({
      ...baseUser,
      type: UserTypeEnum.ADMIN,
    });

    renderHook(() => useDesktopNotifications());

    expect(streamHandler).toBeNull();
    expect(chatMessageHandler).toBeNull();
  });

  it("deduplicates repeated SSE notification IDs and skips already-read fallback items", async () => {
    renderHook(() => useDesktopNotifications());

    act(() => {
      streamHandler?.({
        notification: sampleNotification,
        fetchLatest: () =>
          Promise.resolve({
            notifications: [sampleNotification],
            hasUnreadNotifications: true,
          }),
      });
      streamHandler?.({
        notification: sampleNotification,
        fetchLatest: () =>
          Promise.resolve({
            notifications: [sampleNotification],
            hasUnreadNotifications: true,
          }),
      });
    });

    expect(notifyMock).toHaveBeenCalledTimes(1);

    act(() => {
      streamHandler?.({
        notification: null,
        fetchLatest: () =>
          Promise.resolve({
            notifications: [
              { ...sampleNotification, id: "notif-read", read: true },
            ],
            hasUnreadNotifications: false,
          }),
      });
    });

    await waitFor(() => {
      expect(notifyMock).toHaveBeenCalledTimes(1);
    });
  });

  it("deduplicates repeated chat messages and notifies for other chats or unfocused tabs", () => {
    useChatStore.getState().setActiveChatId("chat-1");
    renderHook(() => useDesktopNotifications());

    act(() => {
      chatMessageHandler?.(
        buildChatEvent(
          { id: "msg-other-chat", chatId: "chat-2", senderAvatar: null },
          {
            id: "chat-2",
            type: ChatTypeEnum.TICKET,
            ticketId: "ticket-9",
            ticketCode: 9,
            otherUserAvatar: null,
          },
        ),
      );
      chatMessageHandler?.(
        buildChatEvent(
          { id: "msg-other-chat", chatId: "chat-2", senderAvatar: null },
          {
            id: "chat-2",
            type: ChatTypeEnum.TICKET,
            ticketId: "ticket-9",
            ticketCode: 9,
            otherUserAvatar: null,
          },
        ),
      );
    });

    expect(notifyMock).toHaveBeenCalledTimes(1);
    expect(notifyMock).toHaveBeenCalledWith(
      "Carla (#09)",
      {
        body: "Oi, consegue ver isso?",
        icon: "/images/logo-icon.svg",
        tag: "chat-message-msg-other-chat",
      },
      expect.any(Function),
    );

    const onClick = notifyMock.mock.calls[0][2] as () => void;
    onClick();
    expect(pushMock).toHaveBeenCalledWith("/chat?ticketId=ticket-9");

    jest.spyOn(document, "hasFocus").mockReturnValue(false);

    act(() => {
      chatMessageHandler?.(buildChatEvent({ id: "msg-unfocused" }));
    });

    expect(notifyMock).toHaveBeenCalledTimes(2);
  });

  it.each([UserTypeEnum.USER, UserTypeEnum.MEMBER, UserTypeEnum.SUPPORT])(
    "subscribes to SSE and chat events for %s users",
    (userType) => {
      setMockLoggedUser({
        ...baseUser,
        type: userType,
      });

      renderHook(() => useDesktopNotifications());

      expect(streamHandler).not.toBeNull();
      expect(chatMessageHandler).not.toBeNull();
    },
  );
});

