import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { mockLoggedUser } from "@/lib/mocks/logged-user.mock";
import { useLoggedUserStore } from "@/lib/store/use-logged-user-store";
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

  it("logs out and clears the active QueryClient after the inactivity timeout", async () => {
    renderHook(() => useInactivityLogout(3), { wrapper });

    await act(async () => {
      jest.advanceTimersByTime(3 * 60 * 60 * 1000);
    });

    expect(fetchMock).toHaveBeenCalledWith("/api/logout", {
      method: "POST",
      credentials: "include",
    });
    expect(useLoggedUserStore.getState().user).toBeNull();
    expect(clearSpy).toHaveBeenCalledTimes(1);
    expect(replaceMock).toHaveBeenCalledWith("/login");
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
    expect(useLoggedUserStore.getState().user).toEqual(mockLoggedUser);
  });
});
