"use client";

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useMemo } from "react";
import { Pagination } from "../interfaces/pagination";
import { Project } from "../models/project";
import {
  ListProjectsParams,
  ProjectService,
} from "../services/project.service";
import { projectKeys } from "./query-keys";

export function useProjectsQuery(params: ListProjectsParams = {}) {
  const projectService = useMemo(() => new ProjectService(), []);
  const { page = 1, pageSize = 10, query = "", clientId } = params;

  return useQuery({
    queryKey: projectKeys.list({ page, pageSize, query, clientId }),
    queryFn: () =>
      projectService.getAllProjects({ page, pageSize, query, clientId }),
    placeholderData: keepPreviousData,
  });
}

export function useActiveProjectsQuery() {
  const projectService = useMemo(() => new ProjectService(), []);

  return useQuery({
    queryKey: projectKeys.active(),
    queryFn: () => projectService.getAllActiveProjects(),
  });
}

export function useUpsertProjectMutation() {
  const queryClient = useQueryClient();
  const projectService = useMemo(() => new ProjectService(), []);

  return useMutation({
    mutationFn: (project: Project) => projectService.upsertProject(project),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: projectKeys.all });
    },
  });
}

export function useToggleProjectActiveMutation() {
  const queryClient = useQueryClient();
  const projectService = useMemo(() => new ProjectService(), []);

  return useMutation({
    mutationFn: (projectId: string) =>
      projectService.toggleProjectActive(projectId),
    onMutate: async (projectId) => {
      await queryClient.cancelQueries({ queryKey: projectKeys.lists() });
      const previous = queryClient.getQueriesData<Pagination<Project>>({
        queryKey: projectKeys.lists(),
      });

      queryClient.setQueriesData<Pagination<Project>>(
        { queryKey: projectKeys.lists() },
        (current) =>
          current
            ? {
                ...current,
                items: current.items.map((item) =>
                  item.id === projectId
                    ? { ...item, active: !item.active }
                    : item,
                ),
              }
            : current,
      );

      return { previous };
    },
    onError: (_error, _projectId, context) => {
      context?.previous.forEach(([key, data]) => {
        queryClient.setQueryData(key, data);
      });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: projectKeys.all });
    },
  });
}

export function useDeleteProjectMutation() {
  const queryClient = useQueryClient();
  const projectService = useMemo(() => new ProjectService(), []);

  return useMutation({
    mutationFn: (projectId: string) => projectService.deleteProject(projectId),
    onSuccess: (_data, projectId) => {
      queryClient.setQueriesData<Pagination<Project>>(
        { queryKey: projectKeys.lists() },
        (current) =>
          current
            ? {
                ...current,
                items: current.items.filter((item) => item.id !== projectId),
              }
            : current,
      );
      void queryClient.invalidateQueries({ queryKey: projectKeys.all });
    },
  });
}
