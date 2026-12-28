import type { QueryClient } from "@tanstack/react-query";

type SessionExpiredListener = () => void;
type SessionCleanup = () => void;

let registeredQueryClient: QueryClient | null = null;
let sessionExpiredListener: SessionExpiredListener | null = null;
let inFlightUnauthorized: Promise<void> | null = null;
let sessionExpiredNotified = false;
const sessionCleanups = new Set<SessionCleanup>();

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
 * Registers a cleanup callback (such as closing SSE streams) to run whenever
 * the client session ends via logout, inactivity, or a definitive 401.
 */
export function registerSessionCleanup(cleanup: SessionCleanup): () => void {
  sessionCleanups.add(cleanup);

  return () => {
    sessionCleanups.delete(cleanup);
  };
}

/**
 * Runs every registered session cleanup callback.
 */
export function runSessionCleanups(): void {
  sessionCleanups.forEach((cleanup) => {
    try {
      cleanup();
    } catch {
      // Ignore cleanup errors during teardown.
    }
  });
}

/**
 * Registers a UI listener (e.g. from useAuthSession) to display the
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
    runSessionCleanups();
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

