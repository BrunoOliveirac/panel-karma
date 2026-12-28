jest.unmock("@/lib/hooks/use-auth");

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import {
  handleUnauthorizedSession,
  registerQueryClient,
  resetUnauthorizedSession,
} from "@/lib/client/session";
import { UserTypeEnum } from "@/lib/enums/user-type.enum";
import { authKeys } from "@/lib/queries/query-keys";
import { useAuthSession, useCurrentUser } from "./use-auth";

const getProfileMock = jest.fn();
const replaceMock = jest.fn();
let pathname = "/clients";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: replaceMock }),
  usePathname: () => pathname,
}));

jest.mock("js-cookie", () => ({
  get: jest.fn(() => "en"),
}));

jest.mock("@/lib/services/profile.service", () => ({
  ProfileService: jest.fn().mockImplementation(() => ({
    getProfile: (...args: unknown[]) => getProfileMock(...args),
  })),
}));

const user = {
  id: "01",
  name: "Test User",
  email: "user@email.com",
  type: UserTypeEnum.USER,
};

describe("useAuthSession & useCurrentUser", () => {
  const fetchMock = jest.fn();

  const createWrapper = (queryClient?: QueryClient) => {
    const client =
      queryClient ??
      new QueryClient({
        defaultOptions: { queries: { retry: false } },
      });

    const Wrapper = ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client }, children);

    return { client, Wrapper };
  };

  beforeEach(() => {
    pathname = "/clients";
    resetUnauthorizedSession();
    fetchMock.mockClear();
    fetchMock.mockResolvedValue({ ok: true });
    global.fetch = fetchMock as unknown as typeof fetch;
    getProfileMock.mockResolvedValue(user);
  });

  afterEach(() => {
    resetUnauthorizedSession();
  });

  it("loads the profile into the React Query cache and exposes it via useCurrentUser", async () => {
    const { client, Wrapper } = createWrapper();
    const { result } = renderHook(
      () => ({
        session: useAuthSession(),
        currentUser: useCurrentUser(),
      }),
      { wrapper: Wrapper },
    );

    await waitFor(() => {
      expect(result.current.session.isSuccess).toBe(true);
    });

    expect(result.current.session.data?.user).toEqual(user);
    expect(result.current.currentUser).toEqual(user);
    expect(client.getQueryData(authKeys.all)).toEqual({ user, locale: "en" });
  });

  it("redirects a user away from a path they cannot access", async () => {
    pathname = "/dashboard";
    const { Wrapper } = createWrapper();
    renderHook(() => useAuthSession(), { wrapper: Wrapper });

    await waitFor(() => {
      expect(replaceMock).toHaveBeenCalledWith("/home");
    });
  });

  it("does not redirect when the path is allowed", async () => {
    const { Wrapper } = createWrapper();
    renderHook(() => useAuthSession(), { wrapper: Wrapper });

    await waitFor(() => {
      expect(getProfileMock).toHaveBeenCalled();
    });

    expect(replaceMock).not.toHaveBeenCalled();
  });

  it("clears the session and goes to login when the profile request fails", async () => {
    getProfileMock.mockRejectedValue(new Error("unauthorized"));
    const consoleSpy = jest
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    const { client, Wrapper } = createWrapper();
    const clearSpy = jest.spyOn(client, "clear");

    renderHook(() => useAuthSession(), { wrapper: Wrapper });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith("/api/logout", {
        method: "POST",
        credentials: "include",
      });
      expect(replaceMock).toHaveBeenCalledWith("/login");
    });

    expect(clearSpy).toHaveBeenCalled();
    consoleSpy.mockRestore();
  });

  it("opens sessionExpired state when an active session receives a 401 and redirects on acknowledge", async () => {
    const { client, Wrapper } = createWrapper();
    const clearSpy = jest.spyOn(client, "clear");
    const unregister = registerQueryClient(client);

    const { result } = renderHook(() => useAuthSession(), { wrapper: Wrapper });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    await act(async () => {
      await handleUnauthorizedSession();
    });

    expect(result.current.sessionExpired).toBe(true);
    expect(clearSpy).toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledWith("/api/logout", {
      method: "POST",
      credentials: "include",
    });

    act(() => {
      result.current.acknowledgeSessionExpired();
    });

    expect(replaceMock).toHaveBeenCalledWith("/login");
    unregister();
  });
});
