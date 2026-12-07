import { ChatCloseReasonEnum } from "../enums/chat-close-reason.enum";
import { ChatStatusEnum } from "../enums/chat-status.enum";
import { ChatMessage, ChatSummary } from "../interfaces/chat";

export type WsConnectionStatus = "connecting" | "connected" | "disconnected";

export interface WsEnvelope<T = unknown> {
  type: string;
  payload?: T;
  requestId?: string | null;
  timestamp?: string;
}

export interface ChatCreatedEvent {
  chat: ChatSummary;
  initialMessages?: ChatMessage[];
  unreadChatsCount: number;
}

export interface ChatMessageCreatedEvent {
  chatId: string;
  message: ChatMessage;
  chat: ChatSummary;
  unreadChatsCount: number;
  clientMessageId?: string | null;
}

export interface ChatReadUpdatedEvent {
  chatId: string;
  userId: string;
  lastReadAt: string;
  unreadChatsCount: number;
}

export interface ChatClosedEvent {
  chatId: string;
  status: ChatStatusEnum;
  closeReason: ChatCloseReasonEnum;
  closedAt: string;
  closedById?: string | null;
  closedByName?: string | null;
  systemMessage: ChatMessage;
}

export interface WsErrorEvent {
  code: string;
  message: string;
}

export interface WsServerEventMap {
  "ws.connected": { userId: string };
  pong: Record<string, never>;
  "ws.error": WsErrorEvent;
  "chat.created": ChatCreatedEvent;
  "chat.message.created": ChatMessageCreatedEvent;
  "chat.read.updated": ChatReadUpdatedEvent;
  "chat.closed": ChatClosedEvent;
}

export interface WsClientEventMap {
  ping: Record<string, never>;
  "chat.message.send": {
    chatId: string;
    text?: string;
    image?: string;
    audio?: string;
    replyToMessageId?: string | null;
    clientMessageId?: string;
  };
  "chat.read": {
    chatId: string;
  };
}

export type WsServerEventType = keyof WsServerEventMap;
export type WsClientEventType = keyof WsClientEventMap;

