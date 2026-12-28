import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { registerSessionCleanup } from "@/lib/client/session";
import { useInactivityLogout } from "./use-inactivity-logout";

const replaceMock = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: replaceMock }),
}));

describe("useInactivityLogout", () => {
  const fetchMock = jest.fn();
  let queryClient: QueryClient;
  let clearSpy: jest.SpyInstance;

  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client: queryClient }, children);

  beforeEach(() => {
    jest.useFakeTimers();
    queryClient = new QueryClient();
    clearSpy = jest.spyOn(queryClient, "clear");
    fetchMock.mockClear();
    fetchMock.mockResolvedValue({ ok: true });
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("logs out, runs session cleanups, and clears the active QueryClient after the inactivity timeout", async () => {
    const cleanup = jest.fn();
    const unregister = registerSessionCleanup(cleanup);

    renderHook(() => useInactivityLogout(3), { wrapper });

    await act(async () => {
      jest.advanceTimersByTime(3 * 60 * 60 * 1000);
    });

    expect(fetchMock).toHaveBeenCalledWith("/api/logout", {
      method: "POST",
      credentials: "include",
    });
    expect(cleanup).toHaveBeenCalledTimes(1);
    expect(clearSpy).toHaveBeenCalledTimes(1);
    expect(replaceMock).toHaveBeenCalledWith("/login");

    unregister();
  });

  it("resets the timer on user activity", async () => {
    renderHook(() => useInactivityLogout(3), { wrapper });

    await act(async () => {
      jest.advanceTimersByTime(2 * 60 * 60 * 1000);
      window.dispatchEvent(new Event("mousemove"));
      jest.advanceTimersByTime(2 * 60 * 60 * 1000);
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(clearSpy).not.toHaveBeenCalled();
  });
});
