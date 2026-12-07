import { ChatCloseReasonEnum } from "../enums/chat-close-reason.enum";
import { ChatMessageKindEnum } from "../enums/chat-message-kind.enum";
import { ChatStatusEnum } from "../enums/chat-status.enum";
import { ChatTypeEnum } from "../enums/chat-type.enum";
import { TicketStatusEnum } from "../enums/ticket-status.enum";
import { UserTypeEnum } from "../enums/user-type.enum";

export interface ChatContact {
  id: string;
  name: string;
  email: string;
  avatar?: string | null;
  type: UserTypeEnum;
}

export interface ChatMessageReply {
  id: string;
  senderId?: string | null;
  senderName?: string | null;
  kind: ChatMessageKindEnum;
  text?: string | null;
  hasImage: boolean;
  hasAudio: boolean;
}

export interface ChatMessage {
  id: string;
  chatId: string;
  senderId?: string | null;
  senderName?: string | null;
  senderAvatar?: string | null;
  senderType?: UserTypeEnum | null;
  kind: ChatMessageKindEnum;
  systemCode?: string | null;
  text?: string | null;
  image?: string | null;
  audio?: string | null;
  replyTo?: ChatMessageReply | null;
  createdAt: string;
}

export interface SendChatMessagePayload {
  text?: string | null;
  image?: string | null;
  audio?: string | null;
  replyToMessageId?: string | null;
  clientMessageId?: string;
}

export interface ChatMessagePage {
  items: ChatMessage[];
  hasMore: boolean;
  page: number;
  totalPages: number;
  total: number;
}

export interface ChatSummary {
  id: string;
  type: ChatTypeEnum;
  status: ChatStatusEnum;
  ticketId?: string | null;
  ticketCode?: number | null;
  ticketTitle?: string | null;
  ticketStatus?: TicketStatusEnum | null;
  otherUserId?: string | null;
  otherUserName?: string | null;
  otherUserEmail?: string | null;
  otherUserAvatar?: string | null;
  otherUserType?: UserTypeEnum | null;
  unreadCount: number;
  lastReadAt?: string | null;
  lastMessageAt?: string | null;
  lastMessagePreview?: string | null;
  closedAt?: string | null;
  closedById?: string | null;
  closedByName?: string | null;
  closeReason?: ChatCloseReasonEnum | null;
  canSend: boolean;
  readOnlyReason?: "CLOSED" | "UNLINKED" | null;
  createdAt: string;
}
