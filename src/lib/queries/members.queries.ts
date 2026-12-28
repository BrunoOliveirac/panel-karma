"use client";

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useMemo } from "react";
import { MemberService } from "../services/member.service";
import { memberKeys } from "./query-keys";

export function useMembersQuery(query: string, page: number) {
  const memberService = useMemo(() => new MemberService(), []);

  return useQuery({
    queryKey: memberKeys.list({ query, page }),
    queryFn: () => memberService.getAllLinkedMembers(query, page),
    placeholderData: keepPreviousData,
  });
}

export function useMemberLinkedProjectsQuery(memberId: string) {
  const memberService = useMemo(() => new MemberService(), []);

  return useQuery({
    queryKey: memberKeys.linkedProjects(memberId),
    queryFn: () => memberService.getLinkedProjectIds(memberId),
  });
}

export function useCreateMemberMutation() {
  const queryClient = useQueryClient();
  const memberService = useMemo(() => new MemberService(), []);

  return useMutation({
    mutationFn: (payload: {
      name: string;
      email: string;
      password: string;
      projectIds: string[];
    }) => memberService.createMember(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: memberKeys.lists() });
    },
  });
}

export function useLinkMemberMutation() {
  const queryClient = useQueryClient();
  const memberService = useMemo(() => new MemberService(), []);

  return useMutation({
    mutationFn: (email: string) => memberService.linkMember(email),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: memberKeys.lists() });
    },
  });
}

export function useUnlinkMemberMutation() {
  const queryClient = useQueryClient();
  const memberService = useMemo(() => new MemberService(), []);

  return useMutation({
    mutationFn: (memberId: string) => memberService.unlinkMember(memberId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: memberKeys.lists() });
    },
  });
}

export function useManageMemberProjectsMutation(memberId: string) {
  const queryClient = useQueryClient();
  const memberService = useMemo(() => new MemberService(), []);

  return useMutation({
    mutationFn: ({
      projectIds,
      initialProjectIds,
    }: {
      projectIds: string[];
      initialProjectIds: string[];
    }) =>
      memberService.managementProjectMembers(
        memberId,
        projectIds,
        initialProjectIds,
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: memberKeys.linkedProjects(memberId),
      });
    },
  });
}

