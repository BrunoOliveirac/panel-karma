/**
 * @jest-environment node
 */
import {
  ACCESS_TOKEN_COOKIE,
  browserIp,
  clearAuthCookies,
  LEGACY_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
  refreshSession,
  resetRefreshCacheForTests,
  setAuthCookies,
} from "./bff-auth";

describe("bff-auth", () => {
  const fetchMock = jest.fn();

  beforeEach(() => {
    resetRefreshCacheForTests();
    fetchMock.mockReset();
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  describe("browserIp", () => {
    it("extracts the first valid IPv4 address from x-forwarded-for", () => {
      const req = new Request("http://localhost/api/login", {
        headers: { "x-forwarded-for": "203.0.113.5, 10.0.0.1" },
      });

      expect(browserIp(req)).toBe("203.0.113.5");
    });

    it("falls back to x-real-ip and supports IPv6 literals", () => {
      const req = new Request("http://localhost/api/login", {
        headers: { "x-real-ip": "2001:db8::1" },
      });

      expect(browserIp(req)).toBe("2001:db8::1");
    });

    it("rejects non-IP or out-of-range values", () => {
      const badIp = new Request("http://localhost/api/login", {
        headers: { "x-forwarded-for": "999.1.2.3" },
      });
      const hostName = new Request("http://localhost/api/login", {
        headers: { "x-forwarded-for": "evil.example.com" },
      });

      expect(browserIp(badIp)).toBeNull();
      expect(browserIp(hostName)).toBeNull();
    });
  });

  describe("cookies helpers", () => {
    it("sets HttpOnly access and refresh cookies and deletes the legacy token cookie", () => {
      const cookieStore = {
        set: jest.fn(),
        delete: jest.fn(),
      };

      setAuthCookies(cookieStore as never, {
        accessToken: "access-jwt",
        refreshToken: "refresh-opaque",
        accessTokenExpiresIn: 900,
        refreshTokenExpiresIn: 1209600,
      });

      expect(cookieStore.set).toHaveBeenCalledWith(
        ACCESS_TOKEN_COOKIE,
        "access-jwt",
        expect.objectContaining({
          httpOnly: true,
          sameSite: "lax",
          path: "/",
          maxAge: 900,
        }),
      );
      expect(cookieStore.set).toHaveBeenCalledWith(
        REFRESH_TOKEN_COOKIE,
        "refresh-opaque",
        expect.objectContaining({
          httpOnly: true,
          sameSite: "lax",
          path: "/",
          maxAge: 1209600,
        }),
      );
      expect(cookieStore.delete).toHaveBeenCalledWith({
        name: LEGACY_TOKEN_COOKIE,
        path: "/",
      });
    });

    it("clears access, refresh, and legacy cookies", () => {
      const cookieStore = { delete: jest.fn() };

      clearAuthCookies(cookieStore as never);

      expect(cookieStore.delete).toHaveBeenCalledWith({
        name: ACCESS_TOKEN_COOKIE,
        path: "/",
      });
      expect(cookieStore.delete).toHaveBeenCalledWith({
        name: REFRESH_TOKEN_COOKIE,
        path: "/",
      });
      expect(cookieStore.delete).toHaveBeenCalledWith({
        name: LEGACY_TOKEN_COOKIE,
        path: "/",
      });
    });
  });

  describe("refreshSession (single-flight)", () => {
    it("deduplicates concurrent refreshes for the same token and reuses the grace cache", async () => {
      fetchMock.mockImplementation(async () => {
        await new Promise((resolve) => setTimeout(resolve, 10));
        return {
          ok: true,
          json: async () => ({
            accessToken: "next-access",
            refreshToken: "next-refresh",
            accessTokenExpiresIn: 900,
            refreshTokenExpiresIn: 1209600,
          }),
        };
      });

      const [first, second] = await Promise.all([
        refreshSession("same-refresh-token", "198.51.100.7"),
        refreshSession("same-refresh-token", "198.51.100.7"),
      ]);

      expect(first?.accessToken).toBe("next-access");
      expect(second?.accessToken).toBe("next-access");
      expect(fetchMock).toHaveBeenCalledTimes(1);

      // Immediate sequential call within the grace window also reuses the rotated pair
      const third = await refreshSession("same-refresh-token", "198.51.100.7");
      expect(third?.refreshToken).toBe("next-refresh");
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it("returns null and does not cache failures or malformed payloads", async () => {
      fetchMock
        .mockResolvedValueOnce({ ok: false, status: 401 })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ accessToken: "" }),
        })
        .mockRejectedValueOnce(new Error("network down"));

      await expect(refreshSession("bad-token")).resolves.toBeNull();
      await expect(refreshSession("bad-token")).resolves.toBeNull();
      await expect(refreshSession("bad-token")).resolves.toBeNull();
      expect(fetchMock).toHaveBeenCalledTimes(3);
    });
  });
});

