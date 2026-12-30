"use client";

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useMemo } from "react";
import { Pagination } from "../interfaces/pagination";
import { Client } from "../models/client";
import { ClientService, ListClientsParams } from "../services/client.service";
import { clientKeys, projectKeys } from "./query-keys";

export interface UpsertClientVariables {
  id?: string;
  name: string;
  email: string;
  phone: string;
  notes?: string;
  budget: number;
  cover?: string;
  avatar?: string;
  sectorId?: string;
}

export function useClientsQuery(params: ListClientsParams = {}) {
  const clientService = useMemo(() => new ClientService(), []);
  const { page = 1, pageSize = 10, query = "", favorite } = params;

  return useQuery({
    queryKey: clientKeys.list({ page, pageSize, query, favorite }),
    queryFn: () =>
      clientService.getAllClients({ page, pageSize, query, favorite }),
    placeholderData: keepPreviousData,
  });
}

export function useAllClientsQuery() {
  const clientService = useMemo(() => new ClientService(), []);

  return useQuery({
    queryKey: clientKeys.allItems(),
    queryFn: () => clientService.getAllClientsUnpaginated(),
  });
}

export function useUpsertClientMutation() {
  const queryClient = useQueryClient();
  const clientService = useMemo(() => new ClientService(), []);

  return useMutation({
    mutationFn: (payload: UpsertClientVariables) =>
      clientService.upsertClient(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: clientKeys.all });
    },
  });
}

export function useToggleClientFavoriteMutation() {
  const queryClient = useQueryClient();
  const clientService = useMemo(() => new ClientService(), []);

  return useMutation({
    mutationFn: ({
      clientId,
      favorite,
    }: {
      clientId: string;
      favorite: boolean;
    }) => clientService.toggleFavorite(clientId, favorite),
    onMutate: async ({ clientId, favorite }) => {
      await queryClient.cancelQueries({ queryKey: clientKeys.lists() });
      const previous = queryClient.getQueriesData<Pagination<Client>>({
        queryKey: clientKeys.lists(),
      });

      queryClient.setQueriesData<Pagination<Client>>(
        { queryKey: clientKeys.lists() },
        (current) =>
          current
            ? {
                ...current,
                items: current.items.map((item) =>
                  item.id === clientId ? { ...item, favorite } : item,
                ),
              }
            : current,
      );

      return { previous };
    },
    onError: (_error, _variables, context) => {
      context?.previous.forEach(([key, data]) => {
        queryClient.setQueryData(key, data);
      });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: clientKeys.all });
    },
  });
}

export function useDeleteClientMutation() {
  const queryClient = useQueryClient();
  const clientService = useMemo(() => new ClientService(), []);

  return useMutation({
    mutationFn: (clientId: string) => clientService.deleteClient(clientId),
    onSuccess: (_data, clientId) => {
      queryClient.setQueriesData<Pagination<Client>>(
        { queryKey: clientKeys.lists() },
        (current) =>
          current
            ? {
                ...current,
                items: current.items.filter((item) => item.id !== clientId),
              }
            : current,
      );
      void queryClient.invalidateQueries({ queryKey: clientKeys.all });
      void queryClient.invalidateQueries({ queryKey: projectKeys.all });
    },
  });
}
