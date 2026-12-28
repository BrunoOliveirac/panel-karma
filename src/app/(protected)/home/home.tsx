"use client";

import ExportMenu from "@/components/global/export-menu/export-menu";
import { Checkbox } from "@/components/ui/checkbox";
import { TicketStatusEnum } from "@/lib/enums/ticket-status.enum";
import { UserTypeEnum } from "@/lib/enums/user-type.enum";
import {
  applyTicketCountDelta,
  resolvePreviousStatus,
  shouldIgnoreTicketEvent,
  ticketChangesFilteredSet,
  updateListedTicket,
} from "@/lib/helpers/merge-ticket";
import { useCurrentUser } from "@/lib/hooks/use-auth";
import { useTicketStream } from "@/lib/hooks/use-ticket-stream";
import {
  TicketCounts,
  TicketListParams,
  TicketListResponse,
  TicketStreamEvent,
} from "@/lib/models/ticket";
import { ticketKeys } from "@/lib/queries/query-keys";
import {
  useTicketCountsQuery,
  useTicketsListQuery,
} from "@/lib/queries/tickets.queries";
import { useTitle } from "@/lib/store/use-title-store";
import { browserTimeZone } from "@/lib/utils/calendar-day";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDebouncedCallback } from "use-debounce";
import TicketCountCards from "./_ticket-count-cards/ticket-count-cards";
import TicketFilters from "./_ticket-filters/ticket-filters";
import TicketList from "./_ticket-list/ticket-list";

const emptyCounts: TicketCounts = {
  open: 0,
  inProgress: 0,
  resolved: 0,
  cancelled: 0,
  all: 0,
};

export default function Home() {
  const t = useTranslations("home");
  const sharedT = useTranslations("shared");
  const queryClient = useQueryClient();
  const setTitle = useTitle((state) => state.setTitle);
  const user = useCurrentUser();
  const { subscribeToTicket, subscribeToResync } = useTicketStream();

  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [endDate, setEndDate] = useState("");
  const [startDate, setStartDate] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());

  const [status, setStatus] = useState<TicketStatusEnum | null>(() =>
    user?.type === UserTypeEnum.SUPPORT ? TicketStatusEnum.OPEN : null,
  );

  const listParams: TicketListParams = useMemo(
    () => ({
      page,
      query,
      status,
      pageSize: 5,
      endDate: endDate || undefined,
      startDate: startDate || undefined,
      timeZone: startDate || endDate ? browserTimeZone() : undefined,
    }),
    [endDate, page, query, startDate, status],
  );

  const { data: counts = emptyCounts, isSuccess: countsLoaded } =
    useTicketCountsQuery(Boolean(user));
  const {
    data: listData,
    isLoading,
    isSuccess: listLoaded,
  } = useTicketsListQuery(listParams, Boolean(user));

  const bootedRef = useRef(false);
  const queueRef = useRef<TicketStreamEvent[]>([]);
  const applyEventRef = useRef<(event: TicketStreamEvent) => void>(
    () => undefined,
  );

  const tickets = useMemo(() => listData?.items ?? [], [listData?.items]);
  const totalPages = listData?.totalPages ?? 0;

  const isSupport = user?.type === UserTypeEnum.SUPPORT;
  const selectedTicketIds = useMemo(() => [...selectedIds], [selectedIds]);

  const pageSelection = useMemo(() => {
    let selectedCount = 0;

    for (const ticket of tickets) {
      if (selectedIds.has(ticket.id)) selectedCount += 1;
    }

    return {
      allPageSelected: tickets.length > 0 && selectedCount === tickets.length,
      somePageSelected: selectedCount > 0 && selectedCount < tickets.length,
    };
  }, [selectedIds, tickets]);

  /**
   * Select or clear every ticket on the current page.
   * @param checked Whether the page should be selected.
   */
  const togglePage = (checked: boolean) => {
    setSelectedIds((current) => {
      const next = new Set(current);

      for (const ticket of tickets) {
        if (checked) next.add(ticket.id);
        else next.delete(ticket.id);
      }

      return next;
    });
  };

  /**
   * Select or clear a single ticket.
   * @param ticketId The ticket id.
   * @param checked Whether the ticket should be selected.
   */
  const toggleRow = (ticketId: string, checked: boolean) => {
    setSelectedIds((current) => {
      const next = new Set(current);

      if (checked) next.add(ticketId);
      else next.delete(ticketId);

      return next;
    });
  };

  const debouncedSetQuery = useDebouncedCallback((value: string) => {
    setPage(1);
    setQuery(value.trim());
  }, 300);

  const applyEvent = useCallback(
    (event: TicketStreamEvent) => {
      if (!user) return;

      const currentListKey = ticketKeys.list(listParams);
      const currentList =
        queryClient.getQueryData<TicketListResponse>(currentListKey);
      const currentTickets = currentList?.items ?? [];
      const listed = currentTickets.find((item) => item.id === event.ticket.id);

      if (shouldIgnoreTicketEvent(event.ticket, listed)) return;

      const previous = resolvePreviousStatus(event.previousStatus, listed);

      queryClient.setQueryData<TicketCounts>(ticketKeys.counts(), (current) =>
        applyTicketCountDelta(
          current ?? emptyCounts,
          user.type,
          user.id,
          previous,
          event.ticket,
        ),
      );

      if (
        ticketChangesFilteredSet(
          currentTickets,
          event.ticket,
          user.type,
          user.id,
          status,
          query,
          startDate,
          endDate,
          browserTimeZone(),
        )
      ) {
        void queryClient.invalidateQueries({ queryKey: ticketKeys.lists() });
        return;
      }

      const nextTickets = updateListedTicket(
        currentTickets,
        event.ticket,
        user.type,
        user.id,
        status,
        query,
      );

      queryClient.setQueryData<TicketListResponse>(currentListKey, (current) =>
        current ? { ...current, items: nextTickets } : current,
      );
    },
    [endDate, listParams, query, queryClient, startDate, status, user],
  );

  useEffect(() => {
    applyEventRef.current = applyEvent;
  }, [applyEvent]);

  useEffect(() => {
    if (!countsLoaded || !listLoaded || bootedRef.current) return;

    bootedRef.current = true;
    queueRef.current.splice(0).forEach((event) => applyEventRef.current(event));
  }, [countsLoaded, listLoaded]);

  useEffect(() => {
    document.title = `${t("home")} | Karma`;
    setTitle(t("home"));
  }, [setTitle, t]);

  useEffect(() => {
    return subscribeToTicket((event) => {
      if (!bootedRef.current) {
        queueRef.current.push(event);
        return;
      }

      applyEventRef.current(event);
    });
  }, [subscribeToTicket]);

  useEffect(() => {
    return subscribeToResync(() => {
      void queryClient.invalidateQueries({ queryKey: ticketKeys.all });
    });
  }, [queryClient, subscribeToResync]);

  if (!user) return null;

  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-1">
      <div className="grid gap-4 pb-6 md:h-full md:min-h-112 md:grid-cols-2 md:gap-6">
        <div className="contents md:flex md:min-h-0 md:flex-col md:gap-6 md:overflow-hidden">
          <div className="flex shrink-0 flex-col gap-3 sm:flex-row sm:items-center">
            <TicketFilters
              search={search}
              endDate={endDate}
              startDate={startDate}
              className="min-w-0 flex-1"
              onSearchChange={(value) => {
                setSearch(value);
                debouncedSetQuery(value);
              }}
              onPeriodChange={(nextStart, nextEnd) => {
                setPage(1);
                setStartDate(nextStart);
                setEndDate(nextEnd);
              }}
            />

            <div className="flex shrink-0 items-center gap-3">
              <Checkbox
                aria-label={sharedT("select_page")}
                data-slot="select-page"
                disabled={!tickets.length || isLoading}
                checked={
                  pageSelection.somePageSelected
                    ? "indeterminate"
                    : pageSelection.allPageSelected
                }
                onCheckedChange={(checked) => togglePage(checked === true)}
              />

              <ExportMenu
                type="tickets"
                selectedIds={selectedTicketIds}
                paginatedData={tickets}
              />
            </div>
          </div>

          <TicketList
            page={page}
            tickets={tickets}
            isLoading={isLoading}
            totalPages={totalPages}
            viewerType={user.type}
            selectedIds={selectedIds}
            className="max-md:order-3"
            onPageChange={setPage}
            onToggle={toggleRow}
          />
        </div>

        <TicketCountCards
          counts={counts}
          status={status}
          isSupport={isSupport}
          className="max-md:order-2"
          onStatusChange={(nextStatus) => {
            setPage(1);
            setStatus(nextStatus);
          }}
        />
      </div>
    </div>
  );
}
