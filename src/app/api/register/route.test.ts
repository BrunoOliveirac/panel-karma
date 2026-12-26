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

describe("POST /api/register", () => {
  const fetchMock = jest.fn();

  beforeEach(() => {
    cookieSet.mockReset();
    cookieDelete.mockReset();
    fetchMock.mockReset();
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  it("registers via BFF, sets HttpOnly cookies, and hides tokens from browser", async () => {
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
      new Request("http://localhost/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Jane",
          email: "jane@email.com",
          password: "Password1!",
        }),
      }),
    );

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/auth\/register$/),
      expect.objectContaining({ method: "POST" }),
    );

    expect(cookieSet).toHaveBeenCalledWith(
      "access_token",
      "access-jwt",
      expect.objectContaining({ httpOnly: true }),
    );

    expect(cookieSet).toHaveBeenCalledWith(
      "refresh_token",
      "refresh-opaque",
      expect.objectContaining({ httpOnly: true }),
    );

    await expect(response.json()).resolves.toEqual({ ok: true });
  });

  it("forwards conflict errors without setting cookies", async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 409,
      text: async () => JSON.stringify({ code: "EMAIL_ALREADY_EXISTS" }),
      headers: new Headers({ "Content-Type": "application/json" }),
    });

    const response = await POST(
      new Request("http://localhost/api/register", {
        method: "POST",
        body: JSON.stringify({
          name: "Jane",
          email: "jane@email.com",
          password: "Password1!",
        }),
      }),
    );

    expect(response.status).toBe(409);
    expect(cookieSet).not.toHaveBeenCalled();
  });
});

