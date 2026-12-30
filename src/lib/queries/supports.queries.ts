"use client";

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useMemo } from "react";
import { Pagination } from "../interfaces/pagination";
import { Support } from "../models/support";
import {
  ListSupportsParams,
  SupportService,
} from "../services/support.service";
import { supportKeys } from "./query-keys";

export function useSupportsQuery(params: ListSupportsParams = {}) {
  const supportService = useMemo(() => new SupportService(), []);
  const { page = 1, pageSize = 10, query = "" } = params;

  return useQuery({
    queryKey: supportKeys.list({ page, pageSize, query }),
    queryFn: () => supportService.getAllSupports({ page, pageSize, query }),
    placeholderData: keepPreviousData,
  });
}

export function useUpsertSupportMutation() {
  const queryClient = useQueryClient();
  const supportService = useMemo(() => new SupportService(), []);

  return useMutation({
    mutationFn: (payload: Partial<Support> & { password?: string }) =>
      supportService.upsertSupport(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: supportKeys.all });
    },
  });
}

export function useToggleSupportStatusMutation() {
  const queryClient = useQueryClient();
  const supportService = useMemo(() => new SupportService(), []);

  return useMutation({
    mutationFn: (supportId: string) => supportService.toggleStatus(supportId),
    onMutate: async (supportId) => {
      await queryClient.cancelQueries({ queryKey: supportKeys.lists() });
      const previous = queryClient.getQueriesData<Pagination<Support>>({
        queryKey: supportKeys.lists(),
      });

      queryClient.setQueriesData<Pagination<Support>>(
        { queryKey: supportKeys.lists() },
        (current) =>
          current
            ? {
                ...current,
                items: current.items.map((item) =>
                  item.id === supportId
                    ? { ...item, active: !item.active }
                    : item,
                ),
              }
            : current,
      );

      return { previous };
    },
    onError: (_error, _supportId, context) => {
      context?.previous.forEach(([key, data]) => {
        queryClient.setQueryData(key, data);
      });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: supportKeys.all });
    },
  });
}

export function useDeleteSupportMutation() {
  const queryClient = useQueryClient();
  const supportService = useMemo(() => new SupportService(), []);

  return useMutation({
    mutationFn: (supportId: string) => supportService.deleteSupport(supportId),
    onSuccess: (_data, supportId) => {
      queryClient.setQueriesData<Pagination<Support>>(
        { queryKey: supportKeys.lists() },
        (current) =>
          current
            ? {
                ...current,
                items: current.items.filter((item) => item.id !== supportId),
              }
            : current,
      );
      void queryClient.invalidateQueries({ queryKey: supportKeys.all });
    },
  });
}
