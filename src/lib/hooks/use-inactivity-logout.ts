"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { useLoggedUserStore } from "../store/use-logged-user-store";

export function useInactivityLogout(hours = 3) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const timeout = hours * 60 * 60 * 1000;
  const timer = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    const logout = async () => {
      try {
        await fetch("/api/logout", {
          method: "POST",
          credentials: "include",
        });
      } catch {
        // Best-effort server logout; clear client state regardless.
      }

      useLoggedUserStore.setState({ user: null });
      queryClient.clear();
      router.replace("/login");
    };

    const events = [
      "mousemove",
      "mousedown",
      "keydown",
      "scroll",
      "touchstart",
    ];

    const resetTimer = () => {
      if (timer.current) clearTimeout(timer.current);

      timer.current = setTimeout(() => {
        logout();
      }, timeout);
    };

    events.forEach((event) => window.addEventListener(event, resetTimer));
    resetTimer();

    return () => {
      if (timer.current) clearTimeout(timer.current);
      events.forEach((event) => window.removeEventListener(event, resetTimer));
    };
  }, [queryClient, router, timeout]);
}
