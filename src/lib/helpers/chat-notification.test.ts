import { ChatMessageKindEnum } from "../enums/chat-message-kind.enum";
import { ChatStatusEnum } from "../enums/chat-status.enum";
import { ChatTypeEnum } from "../enums/chat-type.enum";
import { ChatMessage, ChatSummary } from "../interfaces/chat";
import { ChatMessageCreatedEvent } from "../ws/ws-types";
import {
  buildChatNotificationBody,
  buildChatNotificationTitle,
  getChatNotificationTargetUrl,
} from "./chat-notification";

const labels = {
  image: "Imagem",
  audio: "Áudio",
};

function buildChat(overrides: Partial<ChatSummary> = {}): ChatSummary {
  return {
    id: "chat-1",
    type: ChatTypeEnum.DIRECT,
    status: ChatStatusEnum.OPEN,
    otherUserId: "user-2",
    otherUserName: "Maria",
    unreadCount: 1,
    canSend: true,
    createdAt: "2026-08-28T10:00:00.000Z",
    ...overrides,
  };
}

function buildMessage(overrides: Partial<ChatMessage> = {}): ChatMessage {
  return {
    id: "msg-1",
    chatId: "chat-1",
    senderId: "user-2",
    senderName: "Maria",
    kind: ChatMessageKindEnum.TEXT,
    text: "Olá, tudo bem?",
    createdAt: "2026-08-28T10:01:00.000Z",
    ...overrides,
  };
}

function buildEvent(
  messageOverrides: Partial<ChatMessage> = {},
  chatOverrides: Partial<ChatSummary> = {},
): ChatMessageCreatedEvent {
  return {
    chatId: chatOverrides.id ?? "chat-1",
    message: buildMessage(messageOverrides),
    chat: buildChat(chatOverrides),
    unreadChatsCount: 1,
  };
}

describe("buildChatNotificationTitle", () => {
  it("uses sender name for direct chats", () => {
    expect(buildChatNotificationTitle(buildEvent(), "Unknown")).toBe("Maria");
  });

  it("appends padded ticket code for ticket chats", () => {
    expect(
      buildChatNotificationTitle(
        buildEvent({}, { type: ChatTypeEnum.TICKET, ticketCode: 7 }),
        "Unknown",
      ),
    ).toBe("Maria (#07)");
  });

  it("falls back to other user name when sender name is blank", () => {
    expect(
      buildChatNotificationTitle(
        buildEvent({ senderName: "   " }, { otherUserName: "João" }),
        "Unknown user",
      ),
    ).toBe("João");
  });

  it("keeps two-digit ticket codes without extra zero padding", () => {
    expect(
      buildChatNotificationTitle(
        buildEvent({}, { type: ChatTypeEnum.TICKET, ticketCode: 12 }),
        "Unknown",
      ),
    ).toBe("Maria (#12)");
  });

  it("falls back to unknown user label when sender and other user names are missing", () => {
    expect(
      buildChatNotificationTitle(
        buildEvent({ senderName: null }, { otherUserName: null }),
        "Unknown user",
      ),
    ).toBe("Unknown user");
  });
});

describe("buildChatNotificationBody", () => {
  it("returns plain text for text-only messages", () => {
    expect(
      buildChatNotificationBody(buildMessage({ text: "Oi!" }), labels),
    ).toBe("Oi!");
  });

  it("returns null when message has no text and no media", () => {
    expect(
      buildChatNotificationBody(buildMessage({ text: "   " }), labels),
    ).toBeNull();
  });

  it("returns image indicator with text when image and text are present", () => {
    expect(
      buildChatNotificationBody(
        buildMessage({
          kind: ChatMessageKindEnum.IMAGE,
          image: "https://example.com/photo.png",
          text: "Veja esse print",
        }),
        labels,
      ),
    ).toBe("📷 Veja esse print");
  });

  it("returns image indicator label when only an image is sent", () => {
    expect(
      buildChatNotificationBody(
        buildMessage({
          kind: ChatMessageKindEnum.IMAGE,
          image: "https://example.com/photo.png",
          text: "",
        }),
        labels,
      ),
    ).toBe("📷 Imagem");
  });

  it("returns audio indicator with text when audio and text are present", () => {
    expect(
      buildChatNotificationBody(
        buildMessage({
          kind: ChatMessageKindEnum.AUDIO,
          audio: "https://example.com/voice.webm",
          text: "Escuta isso",
        }),
        labels,
      ),
    ).toBe("🎤 Escuta isso");
  });

  it("returns audio indicator label when only an audio is sent", () => {
    expect(
      buildChatNotificationBody(
        buildMessage({
          kind: ChatMessageKindEnum.AUDIO,
          audio: "https://example.com/voice.webm",
          text: null,
        }),
        labels,
      ),
    ).toBe("🎤 Áudio");
  });

  it("returns both image and audio indicators when both are present", () => {
    expect(
      buildChatNotificationBody(
        buildMessage({
          image: "https://example.com/photo.png",
          audio: "https://example.com/voice.webm",
          text: null,
        }),
        labels,
      ),
    ).toBe("📷 Imagem · 🎤 Áudio");
  });

  it("returns both indicators with text when image, audio, and text are present", () => {
    expect(
      buildChatNotificationBody(
        buildMessage({
          image: "https://example.com/photo.png",
          audio: "https://example.com/voice.webm",
          text: "Anexo completo",
        }),
        labels,
      ),
    ).toBe("📷 🎤 Anexo completo");
  });
});

describe("getChatNotificationTargetUrl", () => {
  it("returns ticket deep-link for ticket chats", () => {
    expect(
      getChatNotificationTargetUrl(
        buildChat({ type: ChatTypeEnum.TICKET, ticketId: "ticket-42" }),
      ),
    ).toBe("/chat?ticketId=ticket-42");
  });

  it("returns direct user deep-link for direct chats", () => {
    expect(
      getChatNotificationTargetUrl(
        buildChat({ type: ChatTypeEnum.DIRECT, otherUserId: "user-9" }),
      ),
    ).toBe("/chat?directUserId=user-9");
  });

  it("falls back to /chat when identifiers are missing", () => {
    expect(
      getChatNotificationTargetUrl(
        buildChat({ type: ChatTypeEnum.DIRECT, otherUserId: null }),
      ),
    ).toBe("/chat");
  });
});

