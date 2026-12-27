import { QueryClient } from "@tanstack/react-query";
import { mockLoggedUser } from "@/lib/mocks/logged-user.mock";
import { useLoggedUserStore } from "@/lib/store/use-logged-user-store";
import {
  handleUnauthorizedSession,
  registerQueryClient,
  registerSessionExpiredListener,
  resetUnauthorizedSession,
} from "./session";

describe("client session handler", () => {
  const fetchMock = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    resetUnauthorizedSession();
    fetchMock.mockResolvedValue({ ok: true });
    global.fetch = fetchMock as unknown as typeof fetch;
    useLoggedUserStore.getState().setUser(mockLoggedUser);
  });

  afterEach(() => {
    resetUnauthorizedSession();
  });

  it("clears the registered QueryClient, resets user store, and notifies listener once under concurrent 401s", async () => {
    const queryClient = new QueryClient();
    const clearSpy = jest.spyOn(queryClient, "clear");
    const listener = jest.fn();

    const unregisterClient = registerQueryClient(queryClient);
    const unregisterListener = registerSessionExpiredListener(listener);

    let resolveFetch!: () => void;
    fetchMock.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveFetch = () => resolve({ ok: true });
        }),
    );

    const first = handleUnauthorizedSession();
    const second = handleUnauthorizedSession();

    resolveFetch();
    await Promise.all([first, second]);

    // Subsequent 401 while dialog is still open should be ignored
    await handleUnauthorizedSession();

    expect(listener).toHaveBeenCalledTimes(1);
    expect(clearSpy).toHaveBeenCalledTimes(1);
    expect(useLoggedUserStore.getState().user).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith("/api/logout", {
      method: "POST",
      credentials: "include",
    });

    unregisterListener();
    unregisterClient();
  });

  it("allows handling a new 401 after resetUnauthorizedSession is called", async () => {
    const listener = jest.fn();
    const unregisterListener = registerSessionExpiredListener(listener);

    await handleUnauthorizedSession();
    expect(listener).toHaveBeenCalledTimes(1);

    resetUnauthorizedSession();
    await handleUnauthorizedSession();
    expect(listener).toHaveBeenCalledTimes(2);

    unregisterListener();
  });

  it("does not clear a QueryClient after its cleanup function runs", async () => {
    const queryClient = new QueryClient();
    const clearSpy = jest.spyOn(queryClient, "clear");
    const listener = jest.fn();

    const unregisterClient = registerQueryClient(queryClient);
    const unregisterListener = registerSessionExpiredListener(listener);
    unregisterClient();

    await handleUnauthorizedSession();

    expect(clearSpy).not.toHaveBeenCalled();

    unregisterListener();
  });
});

