"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { Support } from "../models/support";
import { SupportService } from "../services/support.service";
import { supportKeys } from "./query-keys";

export function useSupportsQuery() {
  const supportService = useMemo(() => new SupportService(), []);

  return useQuery({
    queryKey: supportKeys.list(),
    queryFn: () => supportService.getAllSupports(),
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
      await queryClient.cancelQueries({ queryKey: supportKeys.list() });
      const previous = queryClient.getQueryData<Support[]>(supportKeys.list());

      queryClient.setQueryData<Support[]>(supportKeys.list(), (current) =>
        current?.map((item) =>
          item.id === supportId ? { ...item, active: !item.active } : item,
        ),
      );

      return { previous };
    },
    onError: (_error, _supportId, context) => {
      if (context?.previous) {
        queryClient.setQueryData(supportKeys.list(), context.previous);
      }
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
      queryClient.setQueryData<Support[]>(supportKeys.list(), (current) =>
        current?.filter((item) => item.id !== supportId),
      );
      void queryClient.invalidateQueries({ queryKey: supportKeys.all });
    },
  });
}

