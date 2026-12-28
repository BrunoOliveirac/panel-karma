"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { Client } from "../models/client";
import { ClientService } from "../services/client.service";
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

export function useClientsQuery() {
  const clientService = useMemo(() => new ClientService(), []);

  return useQuery({
    queryKey: clientKeys.list(),
    queryFn: () => clientService.getAllClients(),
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
      await queryClient.cancelQueries({ queryKey: clientKeys.list() });
      const previous = queryClient.getQueryData<Client[]>(clientKeys.list());

      queryClient.setQueryData<Client[]>(clientKeys.list(), (current) =>
        current?.map((item) =>
          item.id === clientId ? { ...item, favorite } : item,
        ),
      );

      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(clientKeys.list(), context.previous);
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: clientKeys.list() });
    },
  });
}

export function useDeleteClientMutation() {
  const queryClient = useQueryClient();
  const clientService = useMemo(() => new ClientService(), []);

  return useMutation({
    mutationFn: (clientId: string) => clientService.deleteClient(clientId),
    onSuccess: (_data, clientId) => {
      queryClient.setQueryData<Client[]>(clientKeys.list(), (current) =>
        current?.filter((item) => item.id !== clientId),
      );
      void queryClient.invalidateQueries({ queryKey: clientKeys.all });
      void queryClient.invalidateQueries({ queryKey: projectKeys.all });
    },
  });
}

