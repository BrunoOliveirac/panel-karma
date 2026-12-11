import { ChatMessageKindEnum } from "../enums/chat-message-kind.enum";
import { ChatTypeEnum } from "../enums/chat-type.enum";
import { ChatMessage, ChatSummary } from "../interfaces/chat";
import { ChatMessageCreatedEvent } from "../ws/ws-types";

export interface ChatNotificationMediaLabels {
  image: string;
  audio: string;
}

/**
 * Format the ticket code with a leading hash and zero-padding (e.g. #05).
 * @param code - Numeric ticket code.
 * @returns Formatted ticket code string.
 */
function formatTicketCode(code: number): string {
  return `#${String(code).padStart(2, "0")}`;
}

/**
 * Build a WhatsApp-style desktop notification title for an incoming chat message.
 * @param event - Incoming WebSocket chat message event.
 * @param unknownUserLabel - Fallback label when the sender name is unavailable.
 * @returns Sender display name, with ticket code appended for ticket chats.
 */
export function buildChatNotificationTitle(
  event: ChatMessageCreatedEvent,
  unknownUserLabel: string,
): string {
  const senderName =
    event.message.senderName?.trim() ||
    event.chat.otherUserName?.trim() ||
    unknownUserLabel;

  if (
    event.chat.type === ChatTypeEnum.TICKET &&
    event.chat.ticketCode != null
  ) {
    return `${senderName} (${formatTicketCode(event.chat.ticketCode)})`;
  }

  return senderName;
}

/**
 * Build a WhatsApp-style desktop notification body for an incoming chat message,
 * including image/audio indicators alongside or instead of text content.
 * @param message - Incoming chat message.
 * @param labels - Localized labels for image and audio media.
 * @returns Plain-text notification body, or null if the message has no displayable content.
 */
export function buildChatNotificationBody(
  message: ChatMessage,
  labels: ChatNotificationMediaLabels,
): string | null {
  const text = message.text?.trim() ?? "";
  const hasImage =
    Boolean(message.image) || message.kind === ChatMessageKindEnum.IMAGE;
  const hasAudio =
    Boolean(message.audio) || message.kind === ChatMessageKindEnum.AUDIO;

  if (hasImage && hasAudio) {
    return text
      ? `📷 🎤 ${text}`
      : `📷 ${labels.image} · 🎤 ${labels.audio}`;
  }

  if (hasImage) {
    return text ? `📷 ${text}` : `📷 ${labels.image}`;
  }

  if (hasAudio) {
    return text ? `🎤 ${text}` : `🎤 ${labels.audio}`;
  }

  return text || null;
}

/**
 * Resolve the deep-link URL to open the corresponding chat when clicking a notification.
 * @param chat - Chat summary from the WebSocket event.
 * @returns Relative URL path for the chat screen.
 */
export function getChatNotificationTargetUrl(chat: ChatSummary): string {
  if (chat.type === ChatTypeEnum.TICKET && chat.ticketId) {
    return `/chat?ticketId=${encodeURIComponent(chat.ticketId)}`;
  }

  if (chat.otherUserId) {
    return `/chat?directUserId=${encodeURIComponent(chat.otherUserId)}`;
  }

  return "/chat";
}

