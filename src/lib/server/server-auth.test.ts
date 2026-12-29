import { UserTypeEnum } from "@/lib/enums/user-type.enum";
import {
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
} from "@/lib/server/bff-auth";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getServerAuth, requireServerRole } from "./server-auth";

jest.mock("react", () => {
  const actual = jest.requireActual("react");
  return {
    ...actual,
    cache: <T extends (...args: unknown[]) => unknown>(fn: T) => fn,
  };
});

jest.mock("next/headers", () => ({
  cookies: jest.fn(),
}));

jest.mock("next/navigation", () => ({
  redirect: jest.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));

function mockCookies(values: Record<string, string | undefined>) {
  jest.mocked(cookies).mockResolvedValue({
    get: (name: string) =>
      values[name] !== undefined ? { name, value: values[name] } : undefined,
  } as unknown as Awaited<ReturnType<typeof cookies>>);
}

const mockUser = {
  id: "u1",
  name: "Jane Doe",
  email: "jane@karma.com",
  type: UserTypeEnum.USER,
};

describe("server-auth", () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
    global.fetch = jest.fn();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  describe("getServerAuth", () => {
    it("returns unauthenticated when no session cookies exist", async () => {
      mockCookies({});

      await expect(getServerAuth()).resolves.toEqual({
        status: "unauthenticated",
      });
      expect(global.fetch).not.toHaveBeenCalled();
    });

    it("returns needs_refresh when only refresh_token exists", async () => {
      mockCookies({ [REFRESH_TOKEN_COOKIE]: "refresh-123" });

      await expect(getServerAuth()).resolves.toEqual({
        status: "needs_refresh",
      });
      expect(global.fetch).not.toHaveBeenCalled();
    });

    it("returns authenticated with user and resolved locale on 200", async () => {
      mockCookies({
        [ACCESS_TOKEN_COOKIE]: "access-123",
        locale: "pt-br",
      });
      jest.mocked(global.fetch).mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => mockUser,
      } as Response);

      await expect(getServerAuth()).resolves.toEqual({
        status: "authenticated",
        auth: { user: mockUser, locale: "pt-br" },
      });
    });

    it("returns needs_refresh on 401 when refresh_token is present", async () => {
      mockCookies({
        [ACCESS_TOKEN_COOKIE]: "expired-access",
        [REFRESH_TOKEN_COOKIE]: "refresh-123",
      });
      jest.mocked(global.fetch).mockResolvedValue({
        ok: false,
        status: 401,
      } as Response);

      await expect(getServerAuth()).resolves.toEqual({
        status: "needs_refresh",
      });
    });

    it("returns unauthenticated on 401 when refresh_token is absent", async () => {
      mockCookies({ [ACCESS_TOKEN_COOKIE]: "expired-access" });
      jest.mocked(global.fetch).mockResolvedValue({
        ok: false,
        status: 401,
      } as Response);

      await expect(getServerAuth()).resolves.toEqual({
        status: "unauthenticated",
      });
    });
  });

  describe("requireServerRole", () => {
    it("redirects to /login when unauthenticated", async () => {
      mockCookies({});

      await expect(requireServerRole([UserTypeEnum.ADMIN])).rejects.toThrow(
        "NEXT_REDIRECT:/login",
      );
      expect(redirect).toHaveBeenCalledWith("/login");
    });

    it("redirects to the user's home route when role is not allowed", async () => {
      mockCookies({ [ACCESS_TOKEN_COOKIE]: "access-123" });
      jest.mocked(global.fetch).mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => mockUser,
      } as Response);

      await expect(requireServerRole([UserTypeEnum.ADMIN])).rejects.toThrow(
        "NEXT_REDIRECT:/home",
      );
      expect(redirect).toHaveBeenCalledWith("/home");
    });

    it("returns auth when user role is allowed", async () => {
      mockCookies({ [ACCESS_TOKEN_COOKIE]: "access-123", locale: "en" });
      jest.mocked(global.fetch).mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => mockUser,
      } as Response);

      await expect(
        requireServerRole([UserTypeEnum.USER, UserTypeEnum.MEMBER]),
      ).resolves.toEqual({
        user: mockUser,
        locale: "en",
      });
    });

    it("returns null when session needs client BFF refresh", async () => {
      mockCookies({ [REFRESH_TOKEN_COOKIE]: "refresh-123" });

      await expect(
        requireServerRole([UserTypeEnum.ADMIN]),
      ).resolves.toBeNull();
      expect(redirect).not.toHaveBeenCalled();
    });
  });
});

