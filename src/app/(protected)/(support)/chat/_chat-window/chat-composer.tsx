"use client";

import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import {
  ChatMessage,
  ChatMessageReply,
  SendChatMessagePayload,
} from "@/lib/interfaces/chat";
import {
  audioFileToDataUrl,
  compressChatImageToDataUrl,
} from "@/lib/utils/chat-media";
import { ImagePlus, Send, Volume2, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import ChatReplyBox from "./chat-reply-box";

interface ChatComposerProps {
  disabled: boolean;
  replyingTo: ChatMessage | null;
  onCancelReply: () => void;
  onSendMessage: (payload: SendChatMessagePayload) => Promise<void>;
}

function toReplyPreview(message: ChatMessage): ChatMessageReply {
  return {
    id: message.id,
    senderId: message.senderId,
    senderName: message.senderName,
    kind: message.kind,
    text: message.text,
    hasImage: Boolean(message.image),
    hasAudio: Boolean(message.audio),
  };
}

/**
 * Chat input bar supporting multiline text (Enter sends, Shift+Enter adds a line break),
 * image attachments (alone or with caption), audio attachments (alone), and reply previews.
 */
export default function ChatComposer({
  disabled,
  replyingTo,
  onCancelReply,
  onSendMessage,
}: ChatComposerProps) {
  const t = useTranslations("chat");
  const [draft, setDraft] = useState("");
  const [pendingImage, setPendingImage] = useState<string | null>(null);
  const [pendingAudio, setPendingAudio] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
  }, [draft]);

  useEffect(() => {
    if (replyingTo) {
      textareaRef.current?.focus();
    }
  }, [replyingTo]);

  const hasText = draft.trim().length > 0;
  const canSend =
    !disabled &&
    !sending &&
    (hasText || Boolean(pendingImage) || Boolean(pendingAudio));

  const handleSelectImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    try {
      const dataUrl = await compressChatImageToDataUrl(file);
      setPendingAudio(null);
      setPendingImage(dataUrl);
    } catch (err) {
      const code = err instanceof Error ? err.message : "invalid_image";
      toast.error(
        code === "image_too_large"
          ? t("error_image_too_large")
          : t("error_invalid_image"),
      );
    }
  };

  const handleSelectAudio = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    try {
      const dataUrl = await audioFileToDataUrl(file);
      setPendingImage(null);
      setDraft("");
      setPendingAudio(dataUrl);
    } catch (err) {
      const code = err instanceof Error ? err.message : "invalid_audio";
      toast.error(
        code === "audio_too_large"
          ? t("error_audio_too_large")
          : t("error_invalid_audio"),
      );
    }
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!canSend) return;

    const trimmed = draft.trim();
    const payload: SendChatMessagePayload = pendingAudio
      ? {
          audio: pendingAudio,
          replyToMessageId: replyingTo?.id ?? null,
        }
      : {
          text: trimmed || null,
          image: pendingImage,
          replyToMessageId: replyingTo?.id ?? null,
        };

    setSending(true);
    try {
      await onSendMessage(payload);
      setDraft("");
      setPendingImage(null);
      setPendingAudio(null);
      onCancelReply();
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div className="flex flex-col gap-2">
      {replyingTo && (
        <ChatReplyBox
          reply={toReplyPreview(replyingTo)}
          onCancel={onCancelReply}
        />
      )}

      {pendingImage && (
        <div
          data-slot="chat-pending-image"
          className="relative inline-flex w-fit items-center gap-2 rounded-lg border bg-muted/40 p-2"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={pendingImage}
            alt={t("media_image")}
            className="max-h-24 max-w-36 rounded object-cover"
          />

          <Button
            type="button"
            size="icon-sm"
            variant="secondary"
            onClick={() => setPendingImage(null)}
            aria-label={t("remove_attachment")}
            className="absolute -top-2 -right-2 size-6 rounded-full"
          >
            <X className="size-3.5" />
          </Button>
        </div>
      )}

      {pendingAudio && (
        <div
          data-slot="chat-pending-audio"
          className="flex items-center justify-between gap-2 rounded-lg border bg-muted/40 px-3 py-2"
        >
          <audio controls src={pendingAudio} className="h-9 max-w-full flex-1" />

          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            onClick={() => setPendingAudio(null)}
            aria-label={t("remove_attachment")}
          >
            <X className="size-4" />
          </Button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex items-end gap-2">
        <input
          ref={imageInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          onChange={handleSelectImage}
          className="hidden"
        />

        <input
          ref={audioInputRef}
          type="file"
          accept="audio/*"
          onChange={handleSelectAudio}
          className="hidden"
        />

        <Button
          type="button"
          size="icon"
          variant="ghost"
          disabled={disabled || sending || Boolean(pendingAudio)}
          onClick={() => imageInputRef.current?.click()}
          title={t("attach_image")}
          aria-label={t("attach_image")}
          data-slot="chat-attach-image-button"
          className="shrink-0"
        >
          <ImagePlus className="size-4" />
        </Button>

        <Button
          type="button"
          size="icon"
          variant="ghost"
          disabled={disabled || sending || Boolean(pendingImage) || hasText}
          onClick={() => audioInputRef.current?.click()}
          title={t("attach_audio")}
          aria-label={t("attach_audio")}
          data-slot="chat-attach-audio-button"
          className="shrink-0"
        >
          <Volume2 className="size-4" />
        </Button>

        <Textarea
          ref={textareaRef}
          rows={1}
          value={draft}
          disabled={disabled || sending || Boolean(pendingAudio)}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={
            pendingAudio ? t("audio_ready_to_send") : t("message_placeholder")
          }
          data-slot="chat-message-input"
          className="min-h-10 max-h-32 resize-none py-2"
        />

        <Button
          type="submit"
          size="icon"
          disabled={!canSend}
          data-slot="chat-send-button"
          className="shrink-0"
        >
          {sending ? <Spinner /> : <Send className="size-4" />}
        </Button>
      </form>
    </div>
  );
}

