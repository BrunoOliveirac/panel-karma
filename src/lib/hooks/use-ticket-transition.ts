"use client";

import { TicketService } from "@/lib/services/ticket.service";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useCallback, useMemo } from "react";
import { toast } from "sonner";
import { TicketTransition } from "../helpers/ticket-actions";
import { ticketKeys } from "../queries/query-keys";

const successKey = {
  accept: "ticket_accepted",
  resolve: "ticket_resolved",
  cancel: "ticket_cancelled",
} as const;

const errorKey = {
  accept: "could_not_accept",
  resolve: "could_not_resolve",
  cancel: "could_not_cancel",
} as const;

/**
 * Accept, resolve, or cancel a ticket.
 * The home list and the chat share this call, including the toasts.
 */
export function useTicketTransition() {
  const t = useTranslations("home");
  const queryClient = useQueryClient();
  const ticketService = useMemo(() => new TicketService(), []);

  const mutation = useMutation({
    mutationFn: async ({
      ticketId,
      action,
    }: {
      ticketId: string;
      action: TicketTransition;
    }) => {
      if (action === "accept") return ticketService.acceptTicket(ticketId);
      if (action === "resolve") return ticketService.resolveTicket(ticketId);
      return ticketService.cancelTicket(ticketId);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ticketKeys.all });
    },
  });

  const run = useCallback(
    async (ticketId: string, action: TicketTransition): Promise<boolean> => {
      try {
        await mutation.mutateAsync({ ticketId, action });
        toast.success(t(successKey[action]));
        return true;
      } catch (error) {
        console.error(error);
        toast.error(t(errorKey[action]));
        return false;
      }
    },
    [mutation, t],
  );

  return { pending: mutation.isPending, run };
}
