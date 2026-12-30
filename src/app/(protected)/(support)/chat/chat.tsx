"use client";

import { ChatStatusEnum } from "@/lib/enums/chat-status.enum";
import { ChatTypeEnum } from "@/lib/enums/chat-type.enum";
import { UserTypeEnum } from "@/lib/enums/user-type.enum";
import { useCurrentUser } from "@/lib/hooks/use-auth";
import {
  ChatMessage,
  ChatMessagePage,
  ChatSummary,
  SendChatMessagePayload,
} from "@/lib/interfaces/chat";
import { useModal } from "@/lib/providers/modal-provider";
import { useWebSocket } from "@/lib/providers/websocket-provider";
import {
  useChatListQuery,
  useChatMessagesInfiniteQuery,
  useMarkChatReadMutation,
  useSendChatMessageMutation,
} from "@/lib/queries/chat.queries";
import { chatKeys, ticketKeys } from "@/lib/queries/query-keys";
import { chatService } from "@/lib/services/chat.service";
import { TicketService } from "@/lib/services/ticket.service";
import { useChatStore } from "@/lib/store/use-chat-store";
import { useTitle } from "@/lib/store/use-title-store";
import { cn } from "@/lib/utils/cn";
import { InfiniteData, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import Swal from "sweetalert2";
import { useDebounce } from "use-debounce";
import ChatSidebar, { ChatSidebarTab } from "./_chat-sidebar/chat-sidebar";
import ChatWindow from "./_chat-window/chat-window";
import NewChatModal from "./_new-chat-modal/new-chat-modal";

type MessagesInfiniteData = InfiniteData<ChatMessagePage, string | undefined>;

function upsertChatSummary(
  list: ChatSummary[],
  incoming: ChatSummary,
): ChatSummary[] {
  const without = list.filter((item) => item.id !== incoming.id);
  const next = [incoming, ...without];
  return next.sort((a, b) => {
    const aTime = new Date(a.lastMessageAt ?? a.createdAt).getTime();
    const bTime = new Date(b.lastMessageAt ?? b.createdAt).getTime();
    return bTime - aTime;
  });
}

function appendMessageToPages(
  current: MessagesInfiniteData | undefined,
  message: ChatMessage,
): MessagesInfiniteData | undefined {
  if (!current || !current.pages.length) return current;

  const alreadyExists = current.pages.some((page) =>
    page.items.some((item) => item.id === message.id),
  );
  if (alreadyExists) return current;

  const [firstPage, ...restPages] = current.pages;
  return {
    ...current,
    pages: [
      {
        ...firstPage,
        items: [...firstPage.items, message],
      },
      ...restPages,
    ],
  };
}

export default function Chat() {
  const t = useTranslations("chat");
  const sharedT = useTranslations("shared");
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { openModal } = useModal();
  const { status: wsStatus, send, subscribe } = useWebSocket();

  const user = useCurrentUser();
  const setTitle = useTitle((state) => state.setTitle);
  const setActiveChatId = useChatStore((state) => state.setActiveChatId);

  const ticketService = useMemo(() => new TicketService(), []);

  const [tab, setTab] = useState<ChatSidebarTab>("active");
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery] = useDebounce(searchQuery, 250);
  const [selectedChat, setSelectedChat] = useState<ChatSummary | null>(null);
  const [closingChat, setClosingChat] = useState(false);

  const selectedChatIdRef = useRef<string | null>(null);
  const deepLinkHandledRef = useRef<string | null>(null);

  const activeListFilters = useMemo(
    () => ({
      status: ChatStatusEnum.OPEN,
      type: undefined,
      query: tab === "active" ? debouncedQuery : "",
    }),
    [debouncedQuery, tab],
  );

  const historyListFilters = useMemo(
    () => ({
      status: ChatStatusEnum.CLOSED,
      type: ChatTypeEnum.TICKET,
      query: tab === "history" ? debouncedQuery : "",
    }),
    [debouncedQuery, tab],
  );

  const activeChatsQuery = useChatListQuery(activeListFilters, Boolean(user));
  const historyChatsQuery = useChatListQuery(historyListFilters, Boolean(user));

  // Unfiltered lists for accurate tab unread counts when a search query is active
  const unfilteredActiveQuery = useChatListQuery(
    { status: ChatStatusEnum.OPEN, type: undefined, query: "" },
    Boolean(user),
  );
  const unfilteredHistoryQuery = useChatListQuery(
    { status: ChatStatusEnum.CLOSED, type: ChatTypeEnum.TICKET, query: "" },
    Boolean(user),
  );

  const currentListQuery =
    tab === "history" ? historyChatsQuery : activeChatsQuery;
  const chats = useMemo(
    () => currentListQuery.data ?? [],
    [currentListQuery.data],
  );
  const loadingChats = currentListQuery.isLoading;

  const activeUnreadCount = useMemo(
    () =>
      (unfilteredActiveQuery.data ?? []).filter((item) => item.unreadCount > 0)
        .length,
    [unfilteredActiveQuery.data],
  );

  const historyUnreadCount = useMemo(
    () =>
      (unfilteredHistoryQuery.data ?? []).filter((item) => item.unreadCount > 0)
        .length,
    [unfilteredHistoryQuery.data],
  );

  const messagesQuery = useChatMessagesInfiniteQuery(selectedChat?.id ?? null);
  const sendMessageMutation = useSendChatMessageMutation();
  const markChatReadMutation = useMarkChatReadMutation();

  const messages = useMemo(() => {
    const pages = messagesQuery.data?.pages ?? [];
    if (!pages.length) return [];

    // Page 1 holds the newest messages; higher pages hold older messages.
    const seen = new Set<string>();
    const ordered: ChatMessage[] = [];

    for (let i = pages.length - 1; i >= 0; i -= 1) {
      for (const item of pages[i].items) {
        if (!seen.has(item.id)) {
          seen.add(item.id);
          ordered.push(item);
        }
      }
    }

    return ordered;
  }, [messagesQuery.data?.pages]);

  const loadingMessages = messagesQuery.isLoading;
  const hasMoreMessages = Boolean(messagesQuery.hasNextPage);
  const loadingMore = messagesQuery.isFetchingNextPage;

  useEffect(() => {
    if (currentListQuery.isError) {
      toast.error(t("error_loading_chats"));
    }
  }, [currentListQuery.isError, t]);

  useEffect(() => {
    if (messagesQuery.isError) {
      toast.error(t("error_loading_messages"));
    }
  }, [messagesQuery.isError, t]);

  useEffect(() => {
    selectedChatIdRef.current = selectedChat?.id ?? null;
    setActiveChatId(selectedChat?.id ?? null);
  }, [selectedChat, setActiveChatId]);

  useEffect(() => {
    setTitle(t("chat"));
    return () => {
      setActiveChatId(null);
    };
  }, [setTitle, setActiveChatId, t]);

  const updateChatAcrossLists = useCallback(
    (updater: (list: ChatSummary[]) => ChatSummary[]) => {
      const queries = queryClient.getQueriesData<ChatSummary[]>({
        queryKey: chatKeys.lists(),
      });
      queries.forEach(([key, list]) => {
        if (!list) return;
        queryClient.setQueryData<ChatSummary[]>(key, updater(list));
      });
    },
    [queryClient],
  );

  const upsertActiveLists = useCallback(
    (incoming: ChatSummary) => {
      const queries = queryClient.getQueriesData<ChatSummary[]>({
        queryKey: chatKeys.lists(),
      });
      queries.forEach(([key, list]) => {
        const filters = key[2] as
          | { status?: ChatStatusEnum; query?: string }
          | undefined;
        if (filters?.status !== ChatStatusEnum.OPEN || filters?.query) return;
        queryClient.setQueryData<ChatSummary[]>(
          key,
          upsertChatSummary(list ?? [], incoming),
        );
      });
    },
    [queryClient],
  );

  const markChatRead = useCallback(
    async (chatId: string) => {
      updateChatAcrossLists((list) =>
        list.map((item) =>
          item.id === chatId ? { ...item, unreadCount: 0 } : item,
        ),
      );
      setSelectedChat((prev) =>
        prev && prev.id === chatId ? { ...prev, unreadCount: 0 } : prev,
      );

      if (!send("chat.read", { chatId })) {
        try {
          await markChatReadMutation.mutateAsync(chatId);
        } catch {
          // Ignore transient read errors
        }
      }
    },
    [markChatReadMutation, send, updateChatAcrossLists],
  );

  const openChat = useCallback(
    async (chat: ChatSummary) => {
      setSelectedChat(chat);

      if (chat.unreadCount > 0) {
        await markChatRead(chat.id);
      }
    },
    [markChatRead],
  );

  // Handle deep links: /chat?ticketId=... or /chat?directUserId=...
  useEffect(() => {
    const ticketId = searchParams.get("ticketId");
    const directUserId = searchParams.get("directUserId");
    const key = ticketId
      ? `ticket:${ticketId}`
      : directUserId
        ? `direct:${directUserId}`
        : null;

    if (!key || deepLinkHandledRef.current === key) return;
    deepLinkHandledRef.current = key;

    const resolveDeepLink = async () => {
      try {
        const chat = ticketId
          ? await chatService.getByTicketId(ticketId)
          : await chatService.openOrCreateDirectChat(directUserId!);

        const targetTab: ChatSidebarTab =
          chat.type === ChatTypeEnum.TICKET &&
          chat.status === ChatStatusEnum.CLOSED
            ? "history"
            : "active";

        setTab(targetTab);
        if (targetTab === "active") {
          upsertActiveLists(chat);
        } else {
          void queryClient.invalidateQueries({ queryKey: chatKeys.lists() });
        }
        await openChat(chat);
        router.replace("/chat");
      } catch {
        toast.error(t("error_opening_chat"));
      }
    };

    void resolveDeepLink();
  }, [openChat, queryClient, router, searchParams, t, upsertActiveLists]);

  // Subscribe to live WebSocket events and sync directly with React Query cache
  useEffect(() => {
    const unsubCreated = subscribe("chat.created", (event) => {
      upsertActiveLists(event.chat);
    });

    const unsubMessage = subscribe("chat.message.created", (event) => {
      const isCurrentChat = selectedChatIdRef.current === event.chatId;

      queryClient.setQueryData<MessagesInfiniteData>(
        chatKeys.messages(event.chatId),
        (current) => appendMessageToPages(current, event.message),
      );

      const summaryForList: ChatSummary = isCurrentChat
        ? { ...event.chat, unreadCount: 0 }
        : event.chat;

      upsertActiveLists(summaryForList);

      if (isCurrentChat) {
        setSelectedChat(summaryForList);
      }
    });

    const unsubRead = subscribe("chat.read.updated", (event) => {
      updateChatAcrossLists((list) =>
        list.map((item) =>
          item.id === event.chatId
            ? { ...item, unreadCount: 0, lastReadAt: event.lastReadAt }
            : item,
        ),
      );
      setSelectedChat((prev) =>
        prev && prev.id === event.chatId
          ? { ...prev, unreadCount: 0, lastReadAt: event.lastReadAt }
          : prev,
      );
    });

    const unsubClosed = subscribe("chat.closed", (event) => {
      const applyClosed = (item: ChatSummary): ChatSummary => ({
        ...item,
        status: event.status,
        closeReason: event.closeReason,
        closedAt: event.closedAt,
        closedById: event.closedById,
        closedByName: event.closedByName,
        canSend: false,
        readOnlyReason: "CLOSED",
      });

      queryClient.setQueryData<MessagesInfiniteData>(
        chatKeys.messages(event.chatId),
        (current) => appendMessageToPages(current, event.systemMessage),
      );

      if (selectedChatIdRef.current === event.chatId) {
        setSelectedChat((prev) => (prev ? applyClosed(prev) : prev));
      }

      const queries = queryClient.getQueriesData<ChatSummary[]>({
        queryKey: chatKeys.lists(),
      });
      let closedSummary: ChatSummary | null = null;

      queries.forEach(([key, list]) => {
        if (!list) return;
        const filters = key[2] as { status?: ChatStatusEnum } | undefined;

        if (filters?.status === ChatStatusEnum.OPEN) {
          const found = list.find((item) => item.id === event.chatId);
          if (found) closedSummary = applyClosed(found);
          queryClient.setQueryData<ChatSummary[]>(
            key,
            list.filter((item) => item.id !== event.chatId),
          );
        } else if (filters?.status === ChatStatusEnum.CLOSED) {
          const exists = list.some((item) => item.id === event.chatId);
          if (exists) {
            queryClient.setQueryData<ChatSummary[]>(
              key,
              list.map((item) =>
                item.id === event.chatId ? applyClosed(item) : item,
              ),
            );
          } else if (closedSummary) {
            queryClient.setQueryData<ChatSummary[]>(
              key,
              upsertChatSummary(list, closedSummary),
            );
          }
        }
      });
    });

    const unsubError = subscribe("ws.error", (event) => {
      if (event.message === "DIRECT_CHAT_UNLINKED") {
        toast.error(t("readonly_unlinked"));
      }
    });

    return () => {
      unsubCreated();
      unsubMessage();
      unsubRead();
      unsubClosed();
      unsubError();
    };
  }, [queryClient, subscribe, t, updateChatAcrossLists, upsertActiveLists]);

  const handleLoadMore = useCallback(async () => {
    if (
      !selectedChatIdRef.current ||
      messagesQuery.isFetchingNextPage ||
      !messagesQuery.hasNextPage
    ) {
      return null;
    }

    const result = await messagesQuery.fetchNextPage();
    const pages = result.data?.pages;
    if (!pages?.length) return null;

    const latestFetched = pages[pages.length - 1];
    return { items: latestFetched.items, hasMore: latestFetched.hasMore };
  }, [messagesQuery]);

  const handleSendMessage = async (payload: SendChatMessagePayload) => {
    if (!selectedChat) return;

    const hasMedia = Boolean(payload.image || payload.audio);

    if (!hasMedia) {
      const sentViaWs = send("chat.message.send", {
        chatId: selectedChat.id,
        text: payload.text ?? undefined,
        replyToMessageId: payload.replyToMessageId ?? null,
      });

      if (sentViaWs) return;
    }

    try {
      const created = await sendMessageMutation.mutateAsync({
        chatId: selectedChat.id,
        payload,
      });
      queryClient.setQueryData<MessagesInfiniteData>(
        chatKeys.messages(selectedChat.id),
        (current) => appendMessageToPages(current, created),
      );
    } catch {
      toast.error(t("error_sending_message"));
    }
  };

  const handleCloseTicketChat = async () => {
    if (!selectedChat?.ticketId || closingChat) return;

    const result = await Swal.fire({
      theme: "auto",
      icon: "question",
      showCancelButton: true,
      cancelButtonColor: "#d33",
      confirmButtonColor: "#3085d6",
      title: sharedT("are_you_sure"),
      text: t("end_support_confirm"),
      cancelButtonText: sharedT("cancel"),
      confirmButtonText: sharedT("confirm"),
    });

    if (!result.isConfirmed) return;

    setClosingChat(true);
    try {
      await ticketService.resolveTicket(selectedChat.ticketId);
      void queryClient.invalidateQueries({ queryKey: ticketKeys.all });
      toast.success(t("support_ended_success"));
    } catch {
      toast.error(t("support_ended_error"));
    } finally {
      setClosingChat(false);
    }
  };

  const handleOpenNewChat = async () => {
    const created = (await openModal(NewChatModal, {})) as ChatSummary | null;
    if (!created) return;

    setTab("active");
    upsertActiveLists(created);
    await openChat(created);
  };

  const canStartDirectChat =
    user?.type === UserTypeEnum.USER || user?.type === UserTypeEnum.MEMBER;

  return (
    <div className="flex min-h-0 flex-1 overflow-hidden pb-4">
      <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden rounded-xl border bg-card md:grid-cols-[320px_1fr]">
        <div
          className={cn(
            "min-h-0 h-full overflow-hidden",
            selectedChat ? "hidden md:block" : "block",
          )}
        >
          <ChatSidebar
            tab={tab}
            onTabChange={setTab}
            chats={chats}
            loading={loadingChats}
            selectedChatId={selectedChat?.id ?? null}
            onSelectChat={openChat}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            canStartDirectChat={canStartDirectChat}
            onOpenNewChat={handleOpenNewChat}
            activeUnreadCount={activeUnreadCount}
            historyUnreadCount={historyUnreadCount}
          />
        </div>

        <div
          className={cn(
            "min-h-0 h-full overflow-hidden",
            selectedChat ? "block" : "hidden md:block",
          )}
        >
          <ChatWindow
            chat={selectedChat}
            currentUserId={user?.id ?? ""}
            messages={messages}
            loadingMessages={loadingMessages}
            hasMoreMessages={hasMoreMessages}
            loadingMore={loadingMore}
            wsStatus={wsStatus}
            closingChat={closingChat}
            onBack={() => setSelectedChat(null)}
            onLoadMore={handleLoadMore}
            onSendMessage={handleSendMessage}
            onCloseTicketChat={handleCloseTicketChat}
          />
        </div>
      </div>
    </div>
  );
}
