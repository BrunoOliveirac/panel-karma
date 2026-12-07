"use client";

import UserAvatar from "@/components/global/user-avatar/user-avatar";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import { Button } from "@/components/ui/button";
import {
  Message,
  MessageAvatar,
  MessageContent,
  MessageFooter,
  MessageHeader,
} from "@/components/ui/message";
import { ChatMessageKindEnum } from "@/lib/enums/chat-message-kind.enum";
import { ChatMessage } from "@/lib/interfaces/chat";
import { cn } from "@/lib/utils/cn";
import { Reply, Ticket } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import ChatReplyBox from "./chat-reply-box";

interface ChatMessageItemProps {
  message: ChatMessage;
  currentUserId: string;
  ticketCode?: number | null;
  canReply: boolean;
  isHighlighted: boolean;
  onReply: (message: ChatMessage) => void;
  onJumpToMessage: (messageId: string) => void;
  onPreviewImage: (imageSrc: string) => void;
}

function formatTicketCode(code?: number | null): string {
  if (code == null) return "";
  return `#${String(code).padStart(2, "0")}`;
}

/**
 * Renders an individual chat message (system chip, ticket opening bubble, or user message
 * with text, image, audio, and optional quoted reply).
 */
export default function ChatMessageItem({
  message,
  currentUserId,
  ticketCode,
  canReply,
  isHighlighted,
  onReply,
  onJumpToMessage,
  onPreviewImage,
}: ChatMessageItemProps) {
  const t = useTranslations("chat");
  const format = useFormatter();

  const renderSystemText = (): string => {
    const actor = message.senderName ?? t("system_actor");
    switch (message.systemCode) {
      case "chat_started":
        return t("system_chat_started", { name: actor });
      case "chat_closed_resolved":
        return t("system_chat_closed_resolved", { name: actor });
      case "chat_closed_cancelled":
        return t("system_chat_closed_cancelled", { name: actor });
      case "chat_closed_inactivity":
        return t("system_chat_closed_inactivity");
      default:
        return message.text || t("system_event");
    }
  };

  if (message.kind === ChatMessageKindEnum.SYSTEM) {
    return (
      <div className="flex justify-center">
        <span className="rounded-full bg-muted px-3 py-1 text-center text-xs text-muted-foreground">
          {renderSystemText()}
          {message.createdAt
            ? ` · ${format.dateTime(new Date(message.createdAt), {
                timeStyle: "short",
              })}`
            : ""}
        </span>
      </div>
    );
  }

  const isMine = message.senderId === currentUserId;

  const replyAction = canReply ? (
    <Button
      type="button"
      size="icon-sm"
      variant="ghost"
      onClick={() => onReply(message)}
      title={t("reply_message")}
      aria-label={t("reply_message")}
      data-slot={`chat-reply-button-${message.id}`}
      className="size-7 shrink-0 opacity-0 transition-opacity group-hover/msg:opacity-100 focus-visible:opacity-100"
    >
      <Reply className="size-3.5" />
    </Button>
  ) : null;

  if (message.kind === ChatMessageKindEnum.TICKET_OPENING) {
    return (
      <div
        className={cn(
          "group/msg rounded-xl px-1 py-0.5 transition-colors duration-500",
          isHighlighted && "bg-primary/15 ring-2 ring-primary/40",
        )}
      >
        <Message align={isMine ? "end" : "start"}>
          <MessageContent>
            <div
              className={cn(
                "flex w-full items-center gap-1",
                isMine ? "justify-end" : "justify-start",
              )}
            >
              {isMine && replyAction}

              <Bubble
                align={isMine ? "end" : "start"}
                variant="tinted"
                className="max-w-[90%] sm:max-w-[75%]"
              >
                <BubbleContent className="rounded-2xl p-4">
                  <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-primary">
                    <Ticket className="size-3.5" />
                    <span>
                      {t("ticket_opening_label")} {formatTicketCode(ticketCode)}
                    </span>
                  </div>

                  {message.text && (
                    <p className="whitespace-pre-wrap wrap-break-word text-sm">
                      {message.text}
                    </p>
                  )}
                </BubbleContent>
              </Bubble>

              {!isMine && replyAction}
            </div>

            {message.createdAt && (
              <MessageFooter>
                {format.dateTime(new Date(message.createdAt), {
                  timeStyle: "short",
                })}
              </MessageFooter>
            )}
          </MessageContent>
        </Message>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "group/msg rounded-xl px-1 py-0.5 transition-colors duration-500",
        isHighlighted && "bg-primary/15 ring-2 ring-primary/40",
      )}
    >
      <Message align={isMine ? "end" : "start"}>
        {!isMine && (
          <MessageAvatar>
            <UserAvatar
              size={32}
              name={message.senderName ?? "?"}
              avatar={message.senderAvatar}
            />
          </MessageAvatar>
        )}

        <MessageContent>
          {!isMine && message.senderName && (
            <MessageHeader>{message.senderName}</MessageHeader>
          )}

          <div
            className={cn(
              "flex w-full items-center gap-1",
              isMine ? "justify-end" : "justify-start",
            )}
          >
            {isMine && replyAction}

            <Bubble
              align={isMine ? "end" : "start"}
              variant={isMine ? "default" : "muted"}
            >
              <BubbleContent
                className={cn("flex flex-col gap-1.5", message.audio && "p-0!")}
              >
                {message.replyTo && (
                  <ChatReplyBox
                    reply={message.replyTo}
                    isMineBubble={isMine}
                    onClick={() => onJumpToMessage(message.replyTo!.id)}
                  />
                )}

                {message.image && (
                  <button
                    type="button"
                    onClick={() => onPreviewImage(message.image!)}
                    className="overflow-hidden rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={message.image}
                      alt={t("media_image")}
                      className="max-h-72 w-auto max-w-full rounded-lg object-contain"
                    />
                  </button>
                )}

                {message.audio && (
                  <audio
                    controls
                    src={message.audio}
                    className="h-10 w-60 max-w-full"
                  />
                )}

                {message.text && (
                  <p className="whitespace-pre-wrap wrap-break-word">
                    {message.text}
                  </p>
                )}
              </BubbleContent>
            </Bubble>

            {!isMine && replyAction}
          </div>

          {message.createdAt && (
            <MessageFooter>
              {format.dateTime(new Date(message.createdAt), {
                timeStyle: "short",
              })}
            </MessageFooter>
          )}
        </MessageContent>
      </Message>
    </div>
  );
}
