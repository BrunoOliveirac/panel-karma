"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { Sector } from "../models/sector";
import { SectorService } from "../services/sector.service";
import { sectorKeys } from "./query-keys";

export function useSectorsQuery() {
  const sectorService = useMemo(() => new SectorService(), []);

  return useQuery({
    queryKey: sectorKeys.list(),
    queryFn: () => sectorService.getAllSectors(),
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
      await queryClient.cancelQueries({ queryKey: sectorKeys.list() });
      const previous = queryClient.getQueryData<Sector[]>(sectorKeys.list());

      queryClient.setQueryData<Sector[]>(sectorKeys.list(), (current) =>
        current?.map((item) =>
          item.id === sector.id ? { ...item, active: !sector.active } : item,
        ),
      );

      return { previous };
    },
    onError: (_error, _sector, context) => {
      if (context?.previous) {
        queryClient.setQueryData(sectorKeys.list(), context.previous);
      }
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
      queryClient.setQueryData<Sector[]>(sectorKeys.list(), (current) =>
        current?.filter((item) => item.id !== sectorId),
      );
      void queryClient.invalidateQueries({ queryKey: sectorKeys.all });
    },
  });
}

