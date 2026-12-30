"use client";

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  ChatMessagePage,
  SendChatMessagePayload,
} from "../interfaces/chat";
import { chatService, ListChatsParams } from "../services/chat.service";
import { chatKeys } from "./query-keys";

export const CHAT_MESSAGES_PAGE_SIZE = 30;

export function useUnreadChatsCountQuery(enabled = true) {
  return useQuery({
    queryKey: chatKeys.unreadCount(),
    queryFn: () => chatService.getUnreadCount(),
    enabled,
  });
}

export function useChatListQuery(params: ListChatsParams, enabled = true) {
  return useQuery({
    queryKey: chatKeys.list({
      status: params.status,
      type: params.type,
      query: params.query?.trim() || "",
    }),
    queryFn: () => chatService.listChats(params),
    enabled,
  });
}

export function useChatContactsQuery(enabled = true) {
  return useQuery({
    queryKey: chatKeys.contacts(),
    queryFn: () => chatService.listContacts(),
    enabled,
  });
}

export function useChatMessagesInfiniteQuery(chatId: string | null) {
  return useInfiniteQuery<ChatMessagePage, Error>({
    queryKey: chatKeys.messages(chatId ?? ""),
    initialPageParam: undefined as string | undefined,
    enabled: Boolean(chatId),
    queryFn: ({ pageParam }) =>
      chatService.listMessages(
        chatId!,
        pageParam as string | undefined,
        CHAT_MESSAGES_PAGE_SIZE,
      ),
    getNextPageParam: (lastPage) =>
      lastPage.hasMore && lastPage.nextCursor ? lastPage.nextCursor : undefined,
  });
}

export function useSendChatMessageMutation() {
  return useMutation({
    mutationFn: ({
      chatId,
      payload,
    }: {
      chatId: string;
      payload: SendChatMessagePayload;
    }) => chatService.sendMessage(chatId, payload),
  });
}

export function useMarkChatReadMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (chatId: string) => chatService.markAsRead(chatId),
    onSuccess: (count) => {
      queryClient.setQueryData<number>(chatKeys.unreadCount(), Math.max(0, count));
    },
  });
}

export function useOpenDirectChatMutation() {
  return useMutation({
    mutationFn: (targetUserId: string) =>
      chatService.openOrCreateDirectChat(targetUserId),
  });
}

