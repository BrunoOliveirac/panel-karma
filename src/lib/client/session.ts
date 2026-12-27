import type { QueryClient } from "@tanstack/react-query";
import { useLoggedUserStore } from "../store/use-logged-user-store";

type SessionExpiredListener = () => void;

let registeredQueryClient: QueryClient | null = null;
let sessionExpiredListener: SessionExpiredListener | null = null;
let inFlightUnauthorized: Promise<void> | null = null;
let sessionExpiredNotified = false;

/**
 * Registers the active React Query client created by QueryProvider so
 * non-React modules (such as Axios interceptors) clear the real cache.
 */
export function registerQueryClient(client: QueryClient): () => void {
  registeredQueryClient = client;

  return () => {
    if (registeredQueryClient === client) {
      registeredQueryClient = null;
    }
  };
}

/**
 * Registers a UI listener (e.g. from useAuth) to display the
 * SessionExpiredDialog when an active session receives a 401.
 */
export function registerSessionExpiredListener(
  listener: SessionExpiredListener,
): () => void {
  sessionExpiredListener = listener;

  return () => {
    if (sessionExpiredListener === listener) {
      sessionExpiredListener = null;
    }
  };
}

/**
 * Resets the unauthorized single-flight state after the user acknowledges
 * session expiration or logs back in.
 */
export function resetUnauthorizedSession(): void {
  inFlightUnauthorized = null;
  sessionExpiredNotified = false;
}

/**
 * Handles a definitive 401 (after BFF refresh has already failed) using
 * single-flight deduplication so concurrent Axios and WebSocket failures
 * trigger logout and cache cleanup only once.
 */
export function handleUnauthorizedSession(): Promise<void> {
  if (inFlightUnauthorized) {
    return inFlightUnauthorized;
  }

  if (sessionExpiredNotified) {
    return Promise.resolve();
  }

  const listener = sessionExpiredListener;

  if (listener) {
    sessionExpiredNotified = true;
    // Notify UI before clearing React Query so enabled guards disable refetches.
    listener();
  }

  const promise = (async () => {
    useLoggedUserStore.getState().setUser(null);
    registeredQueryClient?.clear();

    try {
      await fetch("/api/logout", {
        method: "POST",
        credentials: "include",
      });
    } catch {
      // Best-effort server logout; BFF already cleared cookies on refresh failure.
    }

    if (!listener && typeof window !== "undefined") {
      window.location.href = "/login";
    }
  })().finally(() => {
    inFlightUnauthorized = null;
  });

  inFlightUnauthorized = promise;
  return promise;
}

