"use client";

import { ChatStatusEnum } from "@/lib/enums/chat-status.enum";
import { ChatTypeEnum } from "@/lib/enums/chat-type.enum";
import { UserTypeEnum } from "@/lib/enums/user-type.enum";
import {
  ChatMessage,
  ChatSummary,
  SendChatMessagePayload,
} from "@/lib/interfaces/chat";
import { useModal } from "@/lib/providers/modal-provider";
import { useWebSocket } from "@/lib/providers/websocket-provider";
import { chatService } from "@/lib/services/chat.service";
import { TicketService } from "@/lib/services/ticket.service";
import { useChatStore } from "@/lib/store/use-chat-store";
import { useLoggedUserStore } from "@/lib/store/use-logged-user-store";
import { useTitle } from "@/lib/store/use-title-store";
import { cn } from "@/lib/utils/cn";
import { useTranslations } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import Swal from "sweetalert2";
import { useDebounce } from "use-debounce";
import ChatSidebar, { ChatSidebarTab } from "./_chat-sidebar/chat-sidebar";
import ChatWindow from "./_chat-window/chat-window";
import NewChatModal from "./_new-chat-modal/new-chat-modal";

const PAGE_SIZE = 30;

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

type UnreadChatIdsByTab = Record<ChatSidebarTab, Set<string>>;

/**
 * Extracts the set of chat IDs that currently have unread messages.
 * @param list Chat summaries returned by the API.
 */
function extractUnreadChatIds(list: ChatSummary[]): Set<string> {
  return new Set(
    list.filter((item) => item.unreadCount > 0).map((item) => item.id),
  );
}

/**
 * Resolves which sidebar tab a chat summary belongs to.
 * @param chat Chat summary containing type and status.
 */
function resolveChatTab(
  chat: Pick<ChatSummary, "type" | "status">,
): ChatSidebarTab | null {
  if (chat.status === ChatStatusEnum.OPEN) return "active";

  if (
    chat.type === ChatTypeEnum.TICKET &&
    chat.status === ChatStatusEnum.CLOSED
  ) {
    return "history";
  }

  return null;
}

/**
 * Removes a chat ID from both tab unread sets if present.
 * @param prev Current unread chat IDs grouped by tab.
 * @param chatId Identifier of the chat marked as read.
 */
function removeUnreadChatId(
  prev: UnreadChatIdsByTab,
  chatId: string,
): UnreadChatIdsByTab {
  if (!prev.active.has(chatId) && !prev.history.has(chatId)) return prev;

  const active = new Set(prev.active);
  const history = new Set(prev.history);
  active.delete(chatId);
  history.delete(chatId);

  return { active, history };
}

/**
 * Synchronizes a single chat's unread presence across the active and history tabs.
 * @param prev Current unread chat IDs grouped by tab.
 * @param chat Updated chat summary.
 */
function syncChatUnreadState(
  prev: UnreadChatIdsByTab,
  chat: Pick<ChatSummary, "id" | "type" | "status" | "unreadCount">,
): UnreadChatIdsByTab {
  const cleaned = removeUnreadChatId(prev, chat.id);

  if (chat.unreadCount <= 0) return cleaned;

  const targetTab = resolveChatTab(chat);
  if (!targetTab) return cleaned;

  const nextTabSet = new Set(cleaned[targetTab]);
  nextTabSet.add(chat.id);

  return {
    ...cleaned,
    [targetTab]: nextTabSet,
  };
}

/**
 * Moves an unread chat ID from the active tab to the history tab when closed.
 * @param prev Current unread chat IDs grouped by tab.
 * @param chatId Identifier of the closed chat.
 */
function moveUnreadChatToHistory(
  prev: UnreadChatIdsByTab,
  chatId: string,
): UnreadChatIdsByTab {
  if (!prev.active.has(chatId)) return prev;

  const active = new Set(prev.active);
  const history = new Set(prev.history);
  active.delete(chatId);
  history.add(chatId);

  return { active, history };
}

export default function Chat() {
  const t = useTranslations("chat");
  const sharedT = useTranslations("shared");
  const router = useRouter();
  const searchParams = useSearchParams();
  const { openModal } = useModal();
  const { status: wsStatus, send, subscribe } = useWebSocket();

  const user = useLoggedUserStore((state) => state.user);
  const setTitle = useTitle((state) => state.setTitle);
  const setActiveChatId = useChatStore((state) => state.setActiveChatId);
  const setUnreadChatsCount = useChatStore(
    (state) => state.setUnreadChatsCount,
  );

  const ticketService = useMemo(() => new TicketService(), []);

  const [tab, setTab] = useState<ChatSidebarTab>("active");
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery] = useDebounce(searchQuery, 250);

  const [chats, setChats] = useState<ChatSummary[]>([]);
  const [unreadChatIdsByTab, setUnreadChatIdsByTab] =
    useState<UnreadChatIdsByTab>(() => ({
      active: new Set(),
      history: new Set(),
    }));
  const [loadingChats, setLoadingChats] = useState(true);
  const [selectedChat, setSelectedChat] = useState<ChatSummary | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [hasMoreMessages, setHasMoreMessages] = useState(false);
  const [messagePage, setMessagePage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [closingChat, setClosingChat] = useState(false);

  const selectedChatIdRef = useRef<string | null>(null);
  const tabRef = useRef<ChatSidebarTab>(tab);
  const deepLinkHandledRef = useRef<string | null>(null);
  const messagePageRef = useRef(1);
  const hasMoreMessagesRef = useRef(false);
  const loadingMoreRef = useRef(false);

  useEffect(() => {
    selectedChatIdRef.current = selectedChat?.id ?? null;
    setActiveChatId(selectedChat?.id ?? null);
  }, [selectedChat, setActiveChatId]);

  useEffect(() => {
    tabRef.current = tab;
  }, [tab]);

  useEffect(() => {
    setTitle(t("chat"));
    return () => {
      setActiveChatId(null);
    };
  }, [setTitle, setActiveChatId, t]);

  const markChatRead = useCallback(
    async (chatId: string) => {
      setChats((prev) =>
        prev.map((item) =>
          item.id === chatId ? { ...item, unreadCount: 0 } : item,
        ),
      );
      setSelectedChat((prev) =>
        prev && prev.id === chatId ? { ...prev, unreadCount: 0 } : prev,
      );
      setUnreadChatIdsByTab((prev) => removeUnreadChatId(prev, chatId));

      if (!send("chat.read", { chatId })) {
        try {
          const unreadCount = await chatService.markAsRead(chatId);
          setUnreadChatsCount(unreadCount);
        } catch {
          // Ignore transient read errors
        }
      }
    },
    [send, setUnreadChatsCount],
  );

  const loadChats = useCallback(
    async (targetTab: ChatSidebarTab, query: string) => {
      setLoadingChats(true);
      try {
        const list = await chatService.listChats({
          status:
            targetTab === "history"
              ? ChatStatusEnum.CLOSED
              : ChatStatusEnum.OPEN,
          type: targetTab === "history" ? ChatTypeEnum.TICKET : undefined,
          query,
        });
        setChats(list);

        if (!query.trim()) {
          setUnreadChatIdsByTab((prev) => ({
            ...prev,
            [targetTab]: extractUnreadChatIds(list),
          }));
        }
      } catch {
        toast.error(t("error_loading_chats"));
      } finally {
        setLoadingChats(false);
      }
    },
    [t],
  );

  useEffect(() => {
    loadChats(tab, debouncedQuery);
  }, [tab, debouncedQuery, loadChats]);

  // Seed history tab unread count on mount so users can see unread closed chats
  useEffect(() => {
    let cancelled = false;

    chatService
      .listChats({
        status: ChatStatusEnum.CLOSED,
        type: ChatTypeEnum.TICKET,
      })
      .then((list) => {
        if (cancelled) return;

        setUnreadChatIdsByTab((prev) => ({
          ...prev,
          history: extractUnreadChatIds(list),
        }));
      })
      .catch(() => {
        // Ignore transient errors; switching to the history tab will sync it
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const openChat = useCallback(
    async (chat: ChatSummary) => {
      setSelectedChat(chat);
      setLoadingMessages(true);
      setMessagePage(1);
      messagePageRef.current = 1;

      try {
        const page = await chatService.listMessages(chat.id, 1, PAGE_SIZE);
        setMessages(page.items);
        setHasMoreMessages(page.hasMore);
        hasMoreMessagesRef.current = page.hasMore;

        if (chat.unreadCount > 0) {
          await markChatRead(chat.id);
        }
      } catch {
        toast.error(t("error_loading_messages"));
      } finally {
        setLoadingMessages(false);
      }
    },
    [markChatRead, t],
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
        setChats((prev) => upsertChatSummary(prev, chat));
        await openChat(chat);
        router.replace("/chat");
      } catch {
        toast.error(t("error_opening_chat"));
      }
    };

    resolveDeepLink();
  }, [searchParams, openChat, router, t]);

  // Subscribe to live WebSocket events
  useEffect(() => {
    const unsubCreated = subscribe("chat.created", (event) => {
      setUnreadChatIdsByTab((prev) => syncChatUnreadState(prev, event.chat));

      if (tabRef.current === "active") {
        setChats((prev) => upsertChatSummary(prev, event.chat));
      }
    });

    const unsubMessage = subscribe("chat.message.created", (event) => {
      const isCurrentChat = selectedChatIdRef.current === event.chatId;

      if (isCurrentChat) {
        setMessages((prev) => {
          if (prev.some((m) => m.id === event.message.id)) return prev;
          return [...prev, event.message];
        });
      }

      const summaryForList: ChatSummary = isCurrentChat
        ? { ...event.chat, unreadCount: 0 }
        : event.chat;

      setUnreadChatIdsByTab((prev) =>
        syncChatUnreadState(prev, summaryForList),
      );

      if (tabRef.current === "active") {
        setChats((prev) => upsertChatSummary(prev, summaryForList));
      }

      if (isCurrentChat) {
        setSelectedChat(summaryForList);
      }
    });

    const unsubRead = subscribe("chat.read.updated", (event) => {
      setChats((prev) =>
        prev.map((item) =>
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
      setUnreadChatIdsByTab((prev) => removeUnreadChatId(prev, event.chatId));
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

      if (selectedChatIdRef.current === event.chatId) {
        setSelectedChat((prev) => (prev ? applyClosed(prev) : prev));
        setMessages((prev) => {
          if (prev.some((m) => m.id === event.systemMessage.id)) return prev;
          return [...prev, event.systemMessage];
        });
      }

      setUnreadChatIdsByTab((prev) =>
        moveUnreadChatToHistory(prev, event.chatId),
      );

      if (tabRef.current === "active") {
        setChats((prev) => prev.filter((item) => item.id !== event.chatId));
      } else {
        setChats((prev) =>
          prev.map((item) =>
            item.id === event.chatId ? applyClosed(item) : item,
          ),
        );
      }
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
  }, [subscribe, t]);

  const handleLoadMore = useCallback(async () => {
    const chatId = selectedChatIdRef.current;
    if (!chatId || loadingMoreRef.current || !hasMoreMessagesRef.current) {
      return null;
    }

    loadingMoreRef.current = true;
    setLoadingMore(true);
    try {
      const nextPage = messagePageRef.current + 1;
      const page = await chatService.listMessages(chatId, nextPage, PAGE_SIZE);
      setMessages((prev) => {
        const existingIds = new Set(prev.map((m) => m.id));
        const older = page.items.filter((m) => !existingIds.has(m.id));
        return [...older, ...prev];
      });
      messagePageRef.current = nextPage;
      hasMoreMessagesRef.current = page.hasMore;
      setHasMoreMessages(page.hasMore);
      setMessagePage(nextPage);
      return { items: page.items, hasMore: page.hasMore };
    } catch {
      toast.error(t("error_loading_messages"));
      return null;
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  }, [t]);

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
      const created = await chatService.sendMessage(selectedChat.id, payload);
      setMessages((prev) =>
        prev.some((m) => m.id === created.id) ? prev : [...prev, created],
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
    setChats((prev) => upsertChatSummary(prev, created));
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
            activeUnreadCount={unreadChatIdsByTab.active.size}
            historyUnreadCount={unreadChatIdsByTab.history.size}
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
