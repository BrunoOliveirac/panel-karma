"use client";

import { QueryClient, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { registerSessionCleanup } from "../client/session";
import { TicketStatusEnum } from "../enums/ticket-status.enum";
import { Ticket, TicketStreamEvent } from "../models/ticket";
import { ticketKeys } from "../queries/query-keys";
import { useCurrentUser } from "./use-auth";

const ticketListeners = new Set<(event: TicketStreamEvent) => void>();
const resyncListeners = new Set<() => void>();

let eventSource: EventSource | null = null;
let hasOpened = false;
let activeQueryClient: QueryClient | null = null;
let activeConsumers = 0;

const TICKET_STATUSES = new Set<string>(Object.values(TicketStatusEnum));

function isTicket(value: unknown): value is Ticket {
  if (!value || typeof value !== "object") return false;

  const ticket = value as Record<string, unknown>;

  return (
    typeof ticket.id === "string" &&
    ticket.id.length > 0 &&
    typeof ticket.title === "string" &&
    typeof ticket.description === "string" &&
    typeof ticket.userId === "string" &&
    typeof ticket.status === "string" &&
    TICKET_STATUSES.has(ticket.status)
  );
}

function readPreviousStatus(
  source: Record<string, unknown>,
): TicketStatusEnum | null {
  return typeof source.previousStatus === "string" &&
    TICKET_STATUSES.has(source.previousStatus)
    ? (source.previousStatus as TicketStatusEnum)
    : null;
}

function parseStreamedTicket(data: string): TicketStreamEvent | null {
  if (!data?.trim()) return null;

  try {
    const parsed = JSON.parse(data) as unknown;
    if (!parsed || typeof parsed !== "object") return null;

    const candidate = parsed as Record<string, unknown>;
    const ticket = [candidate, candidate.ticket, candidate.data].find(isTicket);

    if (!ticket) return null;

    return {
      ticket: ticket as Ticket,
      previousStatus: readPreviousStatus(candidate),
    };
  } catch {
    return null;
  }
}

function handleStreamEvent(event: MessageEvent<string>) {
  const streamed = parseStreamedTicket(event.data);
  if (!streamed) return;

  ticketListeners.forEach((listener) => listener(streamed));
}

/**
 * The first open is the initial connection. Later opens are reconnects,
 * which do not replay events missed while the socket was down.
 */
function handleStreamOpen() {
  if (!hasOpened) {
    hasOpened = true;
    return;
  }

  if (activeQueryClient) {
    void activeQueryClient.invalidateQueries({ queryKey: ticketKeys.all });
  }

  resyncListeners.forEach((listener) => listener());
}

function startTicketStream(queryClient: QueryClient) {
  activeQueryClient = queryClient;
  if (eventSource) return;

  eventSource = new EventSource("/api/tickets/stream");
  eventSource.onmessage = handleStreamEvent;
  eventSource.onopen = handleStreamOpen;
  eventSource.addEventListener("ticket", handleStreamEvent);
}

function acquireTicketStream(queryClient: QueryClient) {
  activeConsumers += 1;
  startTicketStream(queryClient);
}

function releaseTicketStream() {
  activeConsumers = Math.max(0, activeConsumers - 1);
  if (activeConsumers === 0) stopTicketSession();
}

export function stopTicketSession() {
  eventSource?.close();
  eventSource = null;
  hasOpened = false;
  activeQueryClient = null;
  activeConsumers = 0;
}

function subscribeToTicket(listener: (event: TicketStreamEvent) => void) {
  ticketListeners.add(listener);
  return () => ticketListeners.delete(listener);
}

function subscribeToResync(listener: () => void) {
  resyncListeners.add(listener);
  return () => resyncListeners.delete(listener);
}

registerSessionCleanup(stopTicketSession);

/**
 * Keep a single ticket SSE connection for the session.
 * Events carry the ticket and the status it had before the change.
 */
export function useTicketStream() {
  const user = useCurrentUser();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!user) {
      stopTicketSession();
      return;
    }

    acquireTicketStream(queryClient);
    return () => {
      releaseTicketStream();
    };
  }, [queryClient, user]);

  return { subscribeToTicket, subscribeToResync };
}
