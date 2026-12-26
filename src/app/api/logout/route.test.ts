/**
 * @jest-environment node
 */
import { POST } from "./route";

const cookieGet = jest.fn();
const cookieDelete = jest.fn();

jest.mock("next/headers", () => ({
  cookies: jest.fn(async () => ({
    get: cookieGet,
    delete: cookieDelete,
  })),
}));

describe("POST /api/logout", () => {
  const fetchMock = jest.fn();

  beforeEach(() => {
    cookieGet.mockReset();
    cookieDelete.mockReset();
    fetchMock.mockReset();
    fetchMock.mockResolvedValue({ ok: true });
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  it("revokes access and refresh tokens on the API and clears all session cookies", async () => {
    cookieGet.mockImplementation((name: string) => {
      if (name === "access_token") return { value: "access-jwt" };
      if (name === "refresh_token") return { value: "refresh-opaque" };
      return undefined;
    });

    const response = await POST();

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/auth\/logout$/),
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ refreshToken: "refresh-opaque" }),
      }),
    );

    const [, init] = fetchMock.mock.calls[0];
    expect(init.headers.get("Authorization")).toBe("Bearer access-jwt");

    expect(cookieDelete).toHaveBeenCalledWith({
      name: "access_token",
      path: "/",
    });
    expect(cookieDelete).toHaveBeenCalledWith({
      name: "refresh_token",
      path: "/",
    });
    expect(cookieDelete).toHaveBeenCalledWith({ name: "token", path: "/" });
    await expect(response.json()).resolves.toEqual({ ok: true });
  });

  it("clears all cookies even when there are no tokens", async () => {
    cookieGet.mockReturnValue(undefined);

    await POST();

    expect(fetchMock).not.toHaveBeenCalled();
    expect(cookieDelete).toHaveBeenCalledWith({
      name: "access_token",
      path: "/",
    });
    expect(cookieDelete).toHaveBeenCalledWith({
      name: "refresh_token",
      path: "/",
    });
  });

  it("still clears cookies when the API revoke fails", async () => {
    cookieGet.mockImplementation((name: string) =>
      name === "access_token" ? { value: "access-jwt" } : undefined,
    );
    fetchMock.mockRejectedValue(new Error("offline"));

    await POST();

    expect(cookieDelete).toHaveBeenCalledWith({
      name: "access_token",
      path: "/",
    });
    expect(cookieDelete).toHaveBeenCalledWith({
      name: "refresh_token",
      path: "/",
    });
  });
});
