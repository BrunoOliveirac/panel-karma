import { useQueryClient } from "@tanstack/react-query";
import { render, renderHook } from "@testing-library/react";
import { AxiosError, AxiosHeaders } from "axios";
import React from "react";
import {
  handleUnauthorizedSession,
  registerSessionExpiredListener,
  resetUnauthorizedSession,
} from "../client/session";
import { QueryProvider } from "./query-provider";

jest.mock("@tanstack/react-query-devtools", () => ({
  ReactQueryDevtools: () => <div data-testid="rq-devtools" />,
}));

function makeAxiosError(status: number): AxiosError {
  const headers = new AxiosHeaders();
  return new AxiosError(
    `HTTP ${status}`,
    "ERR_BAD_RESPONSE",
    { headers },
    undefined,
    {
      status,
      statusText: String(status),
      data: {},
      headers,
      config: { headers },
    },
  );
}

describe("QueryProvider", () => {
  const fetchMock = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    resetUnauthorizedSession();
    fetchMock.mockResolvedValue({ ok: true });
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  afterEach(() => {
    resetUnauthorizedSession();
  });

  it("registers its QueryClient with the session handler and configures defaultOptions", async () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryProvider>{children}</QueryProvider>
    );

    const { result } = renderHook(() => useQueryClient(), { wrapper });
    const client = result.current;
    const clearSpy = jest.spyOn(client, "clear");

    const defaults = client.getDefaultOptions().queries;
    expect(defaults?.staleTime).toBe(60 * 1000);
    expect(defaults?.gcTime).toBe(5 * 60 * 1000);

    const retry = defaults?.retry;
    expect(typeof retry).toBe("function");
    if (typeof retry === "function") {
      expect(retry(0, makeAxiosError(401))).toBe(false);
      expect(retry(0, makeAxiosError(403))).toBe(false);
      expect(retry(0, makeAxiosError(404))).toBe(false);
      expect(retry(0, makeAxiosError(429))).toBe(true);
      expect(retry(0, makeAxiosError(500))).toBe(true);
      expect(retry(2, makeAxiosError(500))).toBe(false);
    }

    const unregisterListener = registerSessionExpiredListener(jest.fn());
    await handleUnauthorizedSession();
    expect(clearSpy).toHaveBeenCalledTimes(1);
    unregisterListener();
  });

  it("does not render ReactQueryDevtools outside development", () => {
    const { queryByTestId } = render(
      <QueryProvider>
        <span>content</span>
      </QueryProvider>,
    );

    expect(queryByTestId("rq-devtools")).toBeNull();
  });
});

