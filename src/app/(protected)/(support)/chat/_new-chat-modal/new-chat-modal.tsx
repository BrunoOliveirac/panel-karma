"use client";

import UserAvatar from "@/components/global/user-avatar/user-avatar";
import {
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Spinner } from "@/components/ui/spinner";
import { ChatContact, ChatSummary } from "@/lib/interfaces/chat";
import { ModalInjectedProps } from "@/lib/providers/modal-provider";
import { chatService } from "@/lib/services/chat.service";
import { Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

export default function NewChatModal({
  closeModal,
}: ModalInjectedProps<ChatSummary | null>) {
  const t = useTranslations("chat");
  const [contacts, setContacts] = useState<ChatContact[]>([]);
  const [loading, setLoading] = useState(true);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    let cancelled = false;
    chatService
      .listContacts()
      .then((list) => {
        if (!cancelled) setContacts(list);
      })
      .catch(() => {
        if (!cancelled) toast.error(t("error_loading_contacts"));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [t]);

  const filteredContacts = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return contacts;
    return contacts.filter(
      (contact) =>
        contact.name.toLowerCase().includes(normalized) ||
        contact.email.toLowerCase().includes(normalized),
    );
  }, [contacts, query]);

  const handleSelect = async (contact: ChatContact) => {
    if (openingId) return;
    setOpeningId(contact.id);
    try {
      const chat = await chatService.openOrCreateDirectChat(contact.id);
      closeModal(chat);
    } catch {
      toast.error(t("error_opening_chat"));
      setOpeningId(null);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle>{t("new_conversation")}</DialogTitle>
        <DialogDescription>{t("new_conversation_description")}</DialogDescription>
      </DialogHeader>

      <InputGroup>
        <InputGroupInput
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("search_contacts")}
          dataSlot="new-chat-search"
        />
        <InputGroupAddon>
          <Search />
        </InputGroupAddon>
      </InputGroup>

      <div className="max-h-80 overflow-y-auto divide-y rounded-lg border">
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Spinner />
          </div>
        ) : filteredContacts.length === 0 ? (
          <div className="py-8 text-center text-sm text-muted-foreground">
            {t("no_contacts_found")}
          </div>
        ) : (
          filteredContacts.map((contact) => (
            <button
              key={contact.id}
              type="button"
              disabled={openingId !== null}
              onClick={() => handleSelect(contact)}
              className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-muted/60 disabled:opacity-60"
            >
              <UserAvatar
                size={36}
                name={contact.name}
                avatar={contact.avatar}
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{contact.name}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {contact.email}
                </p>
              </div>
              {openingId === contact.id && <Spinner />}
            </button>
          ))
        )}
      </div>
    </div>
  );
}

