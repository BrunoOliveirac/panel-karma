/**
 * @jest-environment node
 */
import { POST } from "./route";

const cookieSet = jest.fn();
const cookieDelete = jest.fn();

jest.mock("next/headers", () => ({
  cookies: jest.fn(async () => ({
    set: cookieSet,
    delete: cookieDelete,
  })),
}));

describe("POST /api/login", () => {
  const fetchMock = jest.fn();

  beforeEach(() => {
    cookieSet.mockReset();
    cookieDelete.mockReset();
    fetchMock.mockReset();
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  it("calls Spring Boot directly, stores HttpOnly cookies, and never returns tokens", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        accessToken: "access-jwt",
        refreshToken: "refresh-opaque",
        accessTokenExpiresIn: 900,
        refreshTokenExpiresIn: 1209600,
      }),
      headers: new Headers({ "Content-Type": "application/json" }),
    });

    const response = await POST(
      new Request("http://localhost/api/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-for": "198.51.100.10, 10.0.0.1",
        },
        body: JSON.stringify({ email: "user@email.com", password: "secret" }),
      }),
    );

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/auth\/login$/),
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ email: "user@email.com", password: "secret" }),
      }),
    );

    const [, init] = fetchMock.mock.calls[0];
    expect(init.headers.get("X-Forwarded-For")).toBe("198.51.100.10");

    expect(cookieSet).toHaveBeenCalledWith(
      "access_token",
      "access-jwt",
      expect.objectContaining({
        path: "/",
        httpOnly: true,
        sameSite: "lax",
        maxAge: 900,
      }),
    );

    expect(cookieSet).toHaveBeenCalledWith(
      "refresh_token",
      "refresh-opaque",
      expect.objectContaining({
        path: "/",
        httpOnly: true,
        sameSite: "lax",
        maxAge: 1209600,
      }),
    );

    const json = await response.json();
    expect(json).toEqual({ ok: true });
    expect(json.accessToken).toBeUndefined();
    expect(json.refreshToken).toBeUndefined();
  });

  it("forwards backend error status and Retry-After header without setting cookies", async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 429,
      text: async () =>
        JSON.stringify({ code: "RATE_LIMIT", detail: "Too many requests" }),
      headers: new Headers({
        "Content-Type": "application/json",
        "Retry-After": "45",
      }),
    });

    const response = await POST(
      new Request("http://localhost/api/login", {
        method: "POST",
        body: JSON.stringify({ email: "user@email.com", password: "wrong" }),
      }),
    );

    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("45");
    expect(cookieSet).not.toHaveBeenCalled();
  });
});
