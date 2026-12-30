import { api } from "../client/axios";
import { ChatStatusEnum } from "../enums/chat-status.enum";
import { ChatTypeEnum } from "../enums/chat-type.enum";
import {
  ChatContact,
  ChatMessage,
  ChatMessagePage,
  ChatSummary,
  SendChatMessagePayload,
} from "../interfaces/chat";

export interface ListChatsParams {
  status?: ChatStatusEnum;
  type?: ChatTypeEnum;
  query?: string;
}

export class ChatService {
  public async listChats(params: ListChatsParams = {}): Promise<ChatSummary[]> {
    const response = await api.get<ChatSummary[]>("/chats", {
      params: {
        status: params.status,
        type: params.type,
        query: params.query?.trim() || undefined,
      },
    });
    return response.data;
  }

  public async getUnreadCount(): Promise<number> {
    const response = await api.get<{ count: number }>("/chats/unread-count");
    return response.data.count ?? 0;
  }

  public async listContacts(): Promise<ChatContact[]> {
    const response = await api.get<ChatContact[]>("/chats/contacts");
    return response.data;
  }

  public async openOrCreateDirectChat(
    targetUserId: string,
  ): Promise<ChatSummary> {
    const response = await api.post<ChatSummary>("/chats/direct", {
      targetUserId,
    });
    return response.data;
  }

  public async getByTicketId(ticketId: string): Promise<ChatSummary> {
    const response = await api.get<ChatSummary>(
      `/chats/by-ticket/${encodeURIComponent(ticketId)}`,
    );
    return response.data;
  }

  public async listMessages(
    chatId: string,
    cursor?: string,
    pageSize = 30,
  ): Promise<ChatMessagePage> {
    const response = await api.get<ChatMessagePage>(
      `/chats/${encodeURIComponent(chatId)}/messages`,
      {
        params: { cursor: cursor || undefined, pageSize },
      },
    );
    return response.data;
  }

  public async sendMessage(
    chatId: string,
    payload: SendChatMessagePayload,
  ): Promise<ChatMessage> {
    const response = await api.post<ChatMessage>(
      `/chats/${encodeURIComponent(chatId)}/messages`,
      payload,
    );
    return response.data;
  }

  public async markAsRead(chatId: string): Promise<number> {
    const response = await api.patch<{ count: number }>(
      `/chats/${encodeURIComponent(chatId)}/read`,
    );
    return response.data.count ?? 0;
  }
}

export const chatService = new ChatService();

