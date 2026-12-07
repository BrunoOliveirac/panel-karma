"use client";

import UserAvatar from "@/components/global/user-avatar/user-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@/components/ui/message-scroller";
import { Spinner } from "@/components/ui/spinner";
import { ChatCloseReasonEnum } from "@/lib/enums/chat-close-reason.enum";
import { ChatStatusEnum } from "@/lib/enums/chat-status.enum";
import { ChatTypeEnum } from "@/lib/enums/chat-type.enum";
import {
  ChatMessage,
  ChatSummary,
  SendChatMessagePayload,
} from "@/lib/interfaces/chat";
import { cn } from "@/lib/utils/cn";
import { WsConnectionStatus } from "@/lib/ws/ws-types";
import { ArrowLeft, CheckCircle2, Lock, X } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import ChatComposer from "./chat-composer";
import ChatMessageItem from "./chat-message-item";

interface LoadMoreResult {
  items: ChatMessage[];
  hasMore: boolean;
}

interface ChatWindowProps {
  chat: ChatSummary | null;
  currentUserId: string;
  messages: ChatMessage[];
  loadingMessages: boolean;
  hasMoreMessages: boolean;
  loadingMore: boolean;
  wsStatus: WsConnectionStatus;
  closingChat: boolean;
  onBack?: () => void;
  onLoadMore: () => Promise<LoadMoreResult | null>;
  onSendMessage: (payload: SendChatMessagePayload) => Promise<void>;
  onCloseTicketChat: () => void;
}

const MAX_JUMP_LOAD_PAGES = 10;

function formatTicketCode(code?: number | null): string {
  if (code == null) return "";
  return `#${String(code).padStart(2, "0")}`;
}

function getLocalDayKey(isoDate?: string | null): string {
  if (!isoDate) return "";
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/**
 * Main conversation view displaying the chat header, day-grouped messages,
 * reply jump navigation, image preview overlay, and message composer.
 */
export default function ChatWindow({
  chat,
  currentUserId,
  messages,
  loadingMessages,
  hasMoreMessages,
  loadingMore,
  wsStatus,
  closingChat,
  onBack,
  onLoadMore,
  onSendMessage,
  onCloseTicketChat,
}: ChatWindowProps) {
  const t = useTranslations("chat");
  const format = useFormatter();

  const [replyingTo, setReplyingTo] = useState<ChatMessage | null>(null);
  const [highlightedMessageId, setHighlightedMessageId] = useState<
    string | null
  >(null);
  const [pendingJumpId, setPendingJumpId] = useState<string | null>(null);
  const [previewImageSrc, setPreviewImageSrc] = useState<string | null>(null);

  const messageElementsRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setReplyingTo(null);
    setHighlightedMessageId(null);
    setPendingJumpId(null);
    setPreviewImageSrc(null);
  }, [chat?.id]);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current) {
        clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  const scrollAndHighlight = useCallback((messageId: string): boolean => {
    const element = messageElementsRef.current.get(messageId);
    if (!element) return false;

    element.scrollIntoView({ behavior: "smooth", block: "center" });
    setHighlightedMessageId(messageId);

    if (highlightTimerRef.current) {
      clearTimeout(highlightTimerRef.current);
    }

    highlightTimerRef.current = setTimeout(() => {
      setHighlightedMessageId((current) =>
        current === messageId ? null : current,
      );
    }, 1800);

    return true;
  }, []);

  useEffect(() => {
    if (!pendingJumpId) return;
    if (scrollAndHighlight(pendingJumpId)) {
      setPendingJumpId(null);
    }
  }, [messages, pendingJumpId, scrollAndHighlight]);

  const handleJumpToMessage = useCallback(
    async (targetMessageId: string) => {
      if (scrollAndHighlight(targetMessageId)) return;

      let canKeepLoading = hasMoreMessages;
      let attempts = 0;

      while (canKeepLoading && attempts < MAX_JUMP_LOAD_PAGES) {
        attempts += 1;
        const result = await onLoadMore();
        if (!result) break;

        if (result.items.some((m) => m.id === targetMessageId)) {
          setPendingJumpId(targetMessageId);
          return;
        }

        canKeepLoading = result.hasMore;
      }
    },
    [hasMoreMessages, onLoadMore, scrollAndHighlight],
  );

  const formatDayLabel = (isoDate: string): string => {
    const date = new Date(isoDate);
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);

    const key = getLocalDayKey(isoDate);
    if (key === getLocalDayKey(today.toISOString())) {
      return t("day_today");
    }

    if (key === getLocalDayKey(yesterday.toISOString())) {
      return t("day_yesterday");
    }

    return format.dateTime(date, { dateStyle: "medium" });
  };

  if (!chat) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center text-muted-foreground">
        <p className="text-sm font-medium">{t("select_conversation")}</p>
        <p className="text-xs">{t("select_conversation_hint")}</p>
      </div>
    );
  }

  const isTicket = chat.type === ChatTypeEnum.TICKET;
  const canCloseManually = isTicket && chat.status === ChatStatusEnum.OPEN;

  const renderReadOnlyMessage = (): string => {
    if (chat.readOnlyReason === "UNLINKED") {
      return t("readonly_unlinked");
    }

    if (chat.closeReason === ChatCloseReasonEnum.AUTO_INACTIVITY) {
      return t("readonly_closed_inactivity");
    }

    if (chat.closedByName) {
      return t("readonly_closed_by", { name: chat.closedByName });
    }

    return t("readonly_closed");
  };

  return (
    <div className="relative flex h-full min-h-0 flex-col bg-background">
      <div className="flex shrink-0 items-center justify-between gap-3 border-b px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          {onBack && (
            <Button
              size="icon-sm"
              variant="ghost"
              onClick={onBack}
              className="md:hidden"
            >
              <ArrowLeft className="size-4" />
            </Button>
          )}

          <UserAvatar
            size={38}
            name={chat.otherUserName ?? "?"}
            avatar={chat.otherUserAvatar}
          />

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="truncate text-sm font-semibold">
                {chat.otherUserName ?? t("unknown_user")}
              </p>

              <span
                title={t(`ws_status_${wsStatus}`)}
                className={cn(
                  "inline-block size-2 shrink-0 rounded-full",
                  wsStatus === "connected" && "bg-emerald-500",
                  wsStatus === "connecting" && "bg-amber-500",
                  wsStatus === "disconnected" && "bg-destructive",
                )}
              />
            </div>

            {isTicket ? (
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Badge variant="outline" className="h-4 px-1.5 text-[10px]">
                  {formatTicketCode(chat.ticketCode)}
                </Badge>
                <span className="truncate">{chat.ticketTitle}</span>
              </div>
            ) : (
              <p className="truncate text-xs text-muted-foreground">
                {chat.otherUserEmail}
              </p>
            )}
          </div>
        </div>

        {canCloseManually && (
          <Button
            size="sm"
            variant="outline"
            disabled={closingChat}
            onClick={onCloseTicketChat}
            data-slot="close-ticket-chat-button"
            className="shrink-0 gap-1.5"
          >
            {closingChat ? (
              <Spinner />
            ) : (
              <CheckCircle2 className="size-4 text-emerald-600" />
            )}
            <span>{t("end_support")}</span>
          </Button>
        )}
      </div>

      <div className="relative min-h-0 flex-1">
        {loadingMessages ? (
          <div className="flex h-full items-center justify-center">
            <Spinner />
          </div>
        ) : (
          <MessageScrollerProvider key={chat.id} autoScroll>
            <MessageScroller>
              <MessageScrollerViewport>
                <MessageScrollerContent className="gap-3 p-4">
                  {hasMoreMessages && (
                    <div className="flex justify-center">
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={loadingMore}
                        onClick={() => {
                          void onLoadMore();
                        }}
                      >
                        {loadingMore ? <Spinner /> : t("load_older_messages")}
                      </Button>
                    </div>
                  )}

                  {messages.length === 0 ? (
                    <div className="my-auto py-8 text-center text-sm text-muted-foreground">
                      {t("start_sending_messages")}
                    </div>
                  ) : (
                    messages.map((message, index) => {
                      const currentDayKey = getLocalDayKey(message.createdAt);
                      const previousDayKey =
                        index > 0
                          ? getLocalDayKey(messages[index - 1].createdAt)
                          : "";
                      const showDayDivider =
                        Boolean(currentDayKey) &&
                        currentDayKey !== previousDayKey;

                      return (
                        <Fragment key={message.id}>
                          {showDayDivider && (
                            <div
                              data-slot={`chat-day-divider-${currentDayKey}`}
                              className="my-1 flex justify-center"
                            >
                              <span className="rounded-full bg-muted/90 px-3 py-1 text-[11px] font-medium text-muted-foreground shadow-xs">
                                {formatDayLabel(message.createdAt)}
                              </span>
                            </div>
                          )}

                          <MessageScrollerItem messageId={message.id}>
                            <div
                              ref={(node) => {
                                if (node) {
                                  messageElementsRef.current.set(
                                    message.id,
                                    node,
                                  );
                                } else {
                                  messageElementsRef.current.delete(message.id);
                                }
                              }}
                            >
                              <ChatMessageItem
                                message={message}
                                currentUserId={currentUserId}
                                ticketCode={chat.ticketCode}
                                canReply={chat.canSend}
                                isHighlighted={
                                  highlightedMessageId === message.id
                                }
                                onReply={setReplyingTo}
                                onJumpToMessage={(id) => {
                                  void handleJumpToMessage(id);
                                }}
                                onPreviewImage={setPreviewImageSrc}
                              />
                            </div>
                          </MessageScrollerItem>
                        </Fragment>
                      );
                    })
                  )}
                </MessageScrollerContent>
              </MessageScrollerViewport>

              <MessageScrollerButton />
            </MessageScroller>
          </MessageScrollerProvider>
        )}
      </div>

      <div className="shrink-0 border-t p-3">
        {chat.canSend ? (
          <ChatComposer
            disabled={!chat.canSend}
            replyingTo={replyingTo}
            onCancelReply={() => setReplyingTo(null)}
            onSendMessage={onSendMessage}
          />
        ) : (
          <div
            data-slot="chat-readonly-banner"
            className="flex items-center justify-center gap-2 rounded-lg bg-muted/70 px-3 py-2.5 text-center text-xs text-muted-foreground"
          >
            <Lock className="size-3.5 shrink-0" />
            <span>{renderReadOnlyMessage()}</span>
          </div>
        )}
      </div>

      {previewImageSrc && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewImageSrc(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
        >
          <Button
            type="button"
            size="icon"
            variant="secondary"
            onClick={() => setPreviewImageSrc(null)}
            aria-label={t("close_preview")}
            className="absolute top-4 right-4 rounded-full"
          >
            <X className="size-4" />
          </Button>

          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewImageSrc}
            alt={t("media_image")}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] max-w-[90vw] rounded-lg object-contain shadow-xl"
          />
        </div>
      )}
    </div>
  );
}
