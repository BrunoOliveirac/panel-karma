"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { Project } from "../models/project";
import { ProjectService } from "../services/project.service";
import { projectKeys } from "./query-keys";

export function useProjectsQuery() {
  const projectService = useMemo(() => new ProjectService(), []);

  return useQuery({
    queryKey: projectKeys.list(),
    queryFn: () => projectService.getAllProjects(),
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
      await queryClient.cancelQueries({ queryKey: projectKeys.list() });
      const previous = queryClient.getQueryData<Project[]>(projectKeys.list());

      queryClient.setQueryData<Project[]>(projectKeys.list(), (current) =>
        current?.map((item) =>
          item.id === projectId ? { ...item, active: !item.active } : item,
        ),
      );

      return { previous };
    },
    onError: (_error, _projectId, context) => {
      if (context?.previous) {
        queryClient.setQueryData(projectKeys.list(), context.previous);
      }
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
      queryClient.setQueryData<Project[]>(projectKeys.list(), (current) =>
        current?.filter((item) => item.id !== projectId),
      );
      void queryClient.invalidateQueries({ queryKey: projectKeys.all });
    },
  });
}
