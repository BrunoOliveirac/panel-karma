import { QueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";

export const STALE_TIME_MS = 60 * 1000;
export const GC_TIME_MS = 5 * 60 * 1000;
export const MAX_RETRY_ATTEMPTS = 2;

export function shouldRetryQuery(
  failureCount: number,
  error: unknown,
): boolean {
  if (isAxiosError(error)) {
    const status = error.response?.status;

    if (status && status >= 400 && status < 500 && status !== 429) {
      return false;
    }
  }

  return failureCount < MAX_RETRY_ATTEMPTS;
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: STALE_TIME_MS,
        gcTime: GC_TIME_MS,
        retry: shouldRetryQuery,
      },
    },
  });
}

