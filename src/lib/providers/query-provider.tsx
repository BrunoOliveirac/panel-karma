"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { isAxiosError } from "axios";
import { ReactNode, useEffect, useState } from "react";
import { registerQueryClient } from "../client/session";

const STALE_TIME_MS = 60 * 1000;
const GC_TIME_MS = 5 * 60 * 1000;
const MAX_RETRY_ATTEMPTS = 2;

function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (isAxiosError(error)) {
    const status = error.response?.status;

    if (status && status >= 400 && status < 500 && status !== 429) {
      return false;
    }
  }

  return failureCount < MAX_RETRY_ATTEMPTS;
}

export function QueryProvider({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: STALE_TIME_MS,
            gcTime: GC_TIME_MS,
            retry: shouldRetryQuery,
          },
        },
      }),
  );

  useEffect(() => registerQueryClient(client), [client]);

  return (
    <QueryClientProvider client={client}>
      {children}
      {process.env.NODE_ENV === "development" && (
        <ReactQueryDevtools initialIsOpen={false} />
      )}
    </QueryClientProvider>
  );
}
