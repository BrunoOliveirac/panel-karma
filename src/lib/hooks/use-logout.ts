"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { runSessionCleanups } from "../client/session";

export function useLogout() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const logout = async () => {
    await fetch("/api/logout", {
      method: "POST",
      credentials: "include",
    });

    runSessionCleanups();
    queryClient.clear();
    router.replace("/login");
  };

  return logout;
}
