"use client";

import NotificationBadge from "@/components/global/notification-badge/notification-badge";
import UserAvatar from "@/components/global/user-avatar/user-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Spinner } from "@/components/ui/spinner";
import { ChatTypeEnum } from "@/lib/enums/chat-type.enum";
import { ChatSummary } from "@/lib/interfaces/chat";
import { cn } from "@/lib/utils/cn";
import {
  History,
  MessageSquarePlus,
  MessagesSquare,
  Search,
} from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";

export type ChatSidebarTab = "active" | "history";

interface ChatSidebarProps {
  tab: ChatSidebarTab;
  onTabChange: (tab: ChatSidebarTab) => void;
  chats: ChatSummary[];
  loading: boolean;
  selectedChatId: string | null;
  onSelectChat: (chat: ChatSummary) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  canStartDirectChat: boolean;
  onOpenNewChat: () => void;
  activeUnreadCount?: number;
  historyUnreadCount?: number;
}

function formatTicketCode(code?: number | null): string {
  if (code == null) return "";
  return `#${String(code).padStart(2, "0")}`;
}

export default function ChatSidebar({
  tab,
  onTabChange,
  chats,
  loading,
  selectedChatId,
  onSelectChat,
  searchQuery,
  onSearchChange,
  canStartDirectChat,
  onOpenNewChat,
  activeUnreadCount = 0,
  historyUnreadCount = 0,
}: ChatSidebarProps) {
  const t = useTranslations("chat");
  const format = useFormatter();

  return (
    <div className="flex h-full min-h-0 flex-col border-r bg-card/50">
      <div className="flex flex-col gap-3 border-b p-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold">{t("chat")}</h2>

          {canStartDirectChat && (
            <Button
              size="sm"
              variant="outline"
              onClick={onOpenNewChat}
              data-slot="new-chat-button"
              className="gap-1.5"
            >
              <MessageSquarePlus className="size-4" />
              <span className="hidden sm:inline">{t("new_conversation")}</span>
            </Button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
          <button
            type="button"
            onClick={() => onTabChange("active")}
            data-slot="chat-tab-active"
            className={cn(
              "flex items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium transition-colors",
              tab === "active"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <MessagesSquare className="size-3.5 shrink-0" />
            <span className="truncate">{t("active_tab")}</span>

            <NotificationBadge
              count={activeUnreadCount}
              data-slot="chat-tab-active-unread"
            />
          </button>

          <button
            type="button"
            onClick={() => onTabChange("history")}
            data-slot="chat-tab-history"
            className={cn(
              "flex items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium transition-colors",
              tab === "history"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <History className="size-3.5 shrink-0" />
            <span className="truncate">{t("history_tab")}</span>

            <NotificationBadge
              count={historyUnreadCount}
              data-slot="chat-tab-history-unread"
            />
          </button>
        </div>

        <InputGroup>
          <InputGroupInput
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t("search_conversations")}
            dataSlot="chat-list-search"
          />
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
        </InputGroup>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto divide-y">
        {loading ? (
          <div className="flex items-center justify-center py-10">
            <Spinner />
          </div>
        ) : chats.length === 0 ? (
          <div className="px-4 py-10 text-center text-sm text-muted-foreground">
            {tab === "history" ? t("empty_history") : t("empty_conversations")}
          </div>
        ) : (
          chats.map((chat) => {
            const isSelected = chat.id === selectedChatId;
            const isTicket = chat.type === ChatTypeEnum.TICKET;
            const timestamp = chat.lastMessageAt ?? chat.createdAt;

            return (
              <button
                key={chat.id}
                type="button"
                onClick={() => onSelectChat(chat)}
                data-slot={`chat-item-${chat.id}`}
                className={cn(
                  "flex w-full items-start gap-3 px-3 py-3 text-left transition-colors hover:bg-muted/60",
                  isSelected && "bg-primary/10 hover:bg-primary/15",
                )}
              >
                <UserAvatar
                  size={40}
                  name={chat.otherUserName ?? "?"}
                  avatar={chat.otherUserAvatar}
                />

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium">
                      {chat.otherUserName ?? t("unknown_user")}
                    </span>

                    {timestamp && (
                      <span className="shrink-0 text-[11px] text-muted-foreground">
                        {format.dateTime(new Date(timestamp), {
                          dateStyle: "short",
                          timeStyle: "short",
                        })}
                      </span>
                    )}
                  </div>

                  {isTicket && (
                    <div className="mt-0.5 flex items-center gap-1.5">
                      <Badge
                        variant="secondary"
                        className="h-4 p-0 text-[10px]"
                      >
                        {formatTicketCode(chat.ticketCode)}
                      </Badge>

                      <span className="truncate text-xs font-medium text-foreground/80">
                        {chat.ticketTitle}
                      </span>
                    </div>
                  )}

                  <div className="mt-1 flex items-center justify-between gap-2">
                    <p className="truncate text-xs text-muted-foreground">
                      {chat.lastMessagePreview === "[image]"
                        ? t("media_image")
                        : chat.lastMessagePreview === "[audio]"
                          ? t("media_audio")
                          : chat.lastMessagePreview || t("no_messages_yet")}
                    </p>

                    <NotificationBadge
                      count={chat.unreadCount}
                      data-slot={`chat-item-unread-${chat.id}`}
                    />
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
