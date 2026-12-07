"use client";

import { Button } from "@/components/ui/button";
import { ChatMessageReply } from "@/lib/interfaces/chat";
import { cn } from "@/lib/utils/cn";
import { ImageIcon, Volume2, X } from "lucide-react";
import { useTranslations } from "next-intl";

interface ChatReplyBoxProps {
  reply: ChatMessageReply;
  isMineBubble?: boolean;
  onClick?: () => void;
  onCancel?: () => void;
  className?: string;
}

/**
 * Displays a compact 2-line preview box for a replied message, used both inside
 * message bubbles (clickable to jump to the original message) and above the composer.
 */
export default function ChatReplyBox({
  reply,
  isMineBubble = false,
  onClick,
  onCancel,
  className,
}: ChatReplyBoxProps) {
  const t = useTranslations("chat");
  const senderLabel = reply.senderName ?? t("unknown_user");

  const previewContent = (
    <div className="min-w-0 flex-1 text-left">
      <p
        className={cn(
          "truncate text-[11px] font-semibold",
          isMineBubble ? "text-primary-foreground/90" : "text-primary",
        )}
      >
        {senderLabel}
      </p>

      <div
        className={cn(
          "mt-0.5 flex items-start gap-1 text-xs",
          isMineBubble ? "text-primary-foreground/80" : "text-muted-foreground",
        )}
      >
        {reply.hasImage && <ImageIcon className="mt-0.5 size-3.5 shrink-0" />}
        {reply.hasAudio && <Volume2 className="mt-0.5 size-3.5 shrink-0" />}

        <span className="line-clamp-2 break-words whitespace-pre-wrap">
          {reply.text
            ? reply.text
            : reply.hasImage
              ? t("media_image")
              : reply.hasAudio
                ? t("media_audio")
                : ""}
        </span>
      </div>
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        data-slot={`chat-reply-quote-${reply.id}`}
        className={cn(
          "mb-1.5 flex w-full items-start gap-2 rounded-lg border-l-3 px-2.5 py-1.5 text-left transition-colors",
          isMineBubble
            ? "border-primary-foreground/70 bg-primary-foreground/15 hover:bg-primary-foreground/20"
            : "border-primary bg-background/70 hover:bg-background",
          className,
        )}
      >
        {previewContent}
      </button>
    );
  }

  return (
    <div
      data-slot="chat-reply-preview"
      className={cn(
        "flex items-center justify-between gap-2 rounded-lg border-l-3 border-primary bg-muted/70 px-3 py-2",
        className,
      )}
    >
      {previewContent}

      {onCancel && (
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          onClick={onCancel}
          aria-label={t("cancel_reply")}
          data-slot="chat-reply-cancel"
          className="shrink-0"
        >
          <X className="size-4" />
        </Button>
      )}
    </div>
  );
}

