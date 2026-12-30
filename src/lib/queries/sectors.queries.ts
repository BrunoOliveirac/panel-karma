"use client";

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useMemo } from "react";
import { Pagination } from "../interfaces/pagination";
import { Sector } from "../models/sector";
import { ListSectorsParams, SectorService } from "../services/sector.service";
import { sectorKeys } from "./query-keys";

export function useSectorsQuery(params: ListSectorsParams = {}) {
  const sectorService = useMemo(() => new SectorService(), []);
  const { page = 1, pageSize = 10, query = "" } = params;

  return useQuery({
    queryKey: sectorKeys.list({ page, pageSize, query }),
    queryFn: () => sectorService.getAllSectors({ page, pageSize, query }),
    placeholderData: keepPreviousData,
  });
}

export function useActiveSectorsQuery() {
  const sectorService = useMemo(() => new SectorService(), []);

  return useQuery({
    queryKey: sectorKeys.active(),
    queryFn: () => sectorService.getAllActiveSectors(),
  });
}

export function useUpsertSectorMutation() {
  const queryClient = useQueryClient();
  const sectorService = useMemo(() => new SectorService(), []);

  return useMutation({
    mutationFn: (sector: Sector) => sectorService.upsertSector(sector),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: sectorKeys.all });
    },
  });
}

export function useToggleSectorStatusMutation() {
  const queryClient = useQueryClient();
  const sectorService = useMemo(() => new SectorService(), []);

  return useMutation({
    mutationFn: (sector: Sector) =>
      sectorService.upsertSector({ ...sector, active: !sector.active }),
    onMutate: async (sector) => {
      await queryClient.cancelQueries({ queryKey: sectorKeys.lists() });
      const previous = queryClient.getQueriesData<Pagination<Sector>>({
        queryKey: sectorKeys.lists(),
      });

      queryClient.setQueriesData<Pagination<Sector>>(
        { queryKey: sectorKeys.lists() },
        (current) =>
          current
            ? {
                ...current,
                items: current.items.map((item) =>
                  item.id === sector.id
                    ? { ...item, active: !sector.active }
                    : item,
                ),
              }
            : current,
      );

      return { previous };
    },
    onError: (_error, _sector, context) => {
      context?.previous.forEach(([key, data]) => {
        queryClient.setQueryData(key, data);
      });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: sectorKeys.all });
    },
  });
}

export function useDeleteSectorMutation() {
  const queryClient = useQueryClient();
  const sectorService = useMemo(() => new SectorService(), []);

  return useMutation({
    mutationFn: (sectorId: string) => sectorService.deleteSector(sectorId),
    onSuccess: (_data, sectorId) => {
      queryClient.setQueriesData<Pagination<Sector>>(
        { queryKey: sectorKeys.lists() },
        (current) =>
          current
            ? {
                ...current,
                items: current.items.filter((item) => item.id !== sectorId),
              }
            : current,
      );
      void queryClient.invalidateQueries({ queryKey: sectorKeys.all });
    },
  });
}
