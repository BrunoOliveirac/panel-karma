"use client";

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useMemo } from "react";
import { TicketListParams } from "../models/ticket";
import { TicketService } from "../services/ticket.service";
import { ticketKeys } from "./query-keys";

export function useTicketCountsQuery(enabled = true) {
  const ticketService = useMemo(() => new TicketService(), []);

  return useQuery({
    queryKey: ticketKeys.counts(),
    queryFn: () => ticketService.countTickets(),
    enabled,
  });
}

export function useTicketsListQuery(params: TicketListParams, enabled = true) {
  const ticketService = useMemo(() => new TicketService(), []);

  return useQuery({
    queryKey: ticketKeys.list(params),
    queryFn: () => ticketService.listTickets(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useCreateTicketMutation() {
  const queryClient = useQueryClient();
  const ticketService = useMemo(() => new TicketService(), []);

  return useMutation({
    mutationFn: (payload: { title: string; description: string }) =>
      ticketService.createTicket(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ticketKeys.all });
    },
  });
}

