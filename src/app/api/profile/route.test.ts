/**
 * @jest-environment node
 */
import { NextRequest } from "next/server";
import { resetRefreshCacheForTests } from "@/lib/server/bff-auth";
import { PUT } from "./route";

const cookieGet = jest.fn();
const cookieSet = jest.fn();
const cookieDelete = jest.fn();

jest.mock("next/headers", () => ({
  cookies: jest.fn(async () => ({
    get: cookieGet,
    set: cookieSet,
    delete: cookieDelete,
  })),
}));

describe("PUT /api/profile", () => {
  const fetchMock = jest.fn();

  beforeEach(() => {
    resetRefreshCacheForTests();
    cookieGet.mockReset();
    cookieSet.mockReset();
    cookieDelete.mockReset();
    fetchMock.mockReset();
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  it("rotates cookies server-side and strips tokens from the response when credentials change", async () => {
    cookieGet.mockImplementation((name: string) =>
      name === "access_token" ? { value: "old-access" } : undefined,
    );

    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        id: "01",
        name: "Jane",
        email: "new@email.com",
        type: "USER",
        tokens: {
          accessToken: "fresh-access",
          refreshToken: "fresh-refresh",
          accessTokenExpiresIn: 900,
          refreshTokenExpiresIn: 1209600,
        },
      }),
      headers: new Headers({ "Content-Type": "application/json" }),
    });

    const response = await PUT(
      new NextRequest("http://localhost/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Jane", email: "new@email.com" }),
      }),
    );

    expect(cookieSet).toHaveBeenCalledWith(
      "access_token",
      "fresh-access",
      expect.objectContaining({ httpOnly: true }),
    );
    expect(cookieSet).toHaveBeenCalledWith(
      "refresh_token",
      "fresh-refresh",
      expect.objectContaining({ httpOnly: true }),
    );

    const body = await response.json();
    expect(body).toEqual({
      id: "01",
      name: "Jane",
      email: "new@email.com",
      type: "USER",
    });
    expect(body.tokens).toBeUndefined();
  });

  it("does not overwrite cookies when profile update returns tokens as null", async () => {
    cookieGet.mockImplementation((name: string) =>
      name === "access_token" ? { value: "current-access" } : undefined,
    );

    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        id: "01",
        name: "Jane Updated",
        email: "jane@email.com",
        type: "USER",
        tokens: null,
      }),
      headers: new Headers({ "Content-Type": "application/json" }),
    });

    const response = await PUT(
      new NextRequest("http://localhost/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Jane Updated", email: "jane@email.com" }),
      }),
    );

    expect(response.status).toBe(200);
    expect(cookieSet).not.toHaveBeenCalled();
    await expect(response.json()).resolves.toEqual({
      id: "01",
      name: "Jane Updated",
      email: "jane@email.com",
      type: "USER",
    });
  });

  it("transparently refreshes and retries on 401", async () => {
    cookieGet.mockImplementation((name: string) => {
      if (name === "access_token") return { value: "expired-access" };
      if (name === "refresh_token") return { value: "valid-refresh" };
      return undefined;
    });

    fetchMock
      .mockResolvedValueOnce({
        ok: false,
        status: 401,
        text: async () => JSON.stringify({ message: "Unauthorized" }),
        headers: new Headers({ "Content-Type": "application/json" }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          accessToken: "renewed-access",
          refreshToken: "renewed-refresh",
          accessTokenExpiresIn: 900,
          refreshTokenExpiresIn: 1209600,
        }),
        headers: new Headers({ "Content-Type": "application/json" }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          id: "01",
          name: "Jane",
          email: "jane@email.com",
          type: "USER",
          tokens: null,
        }),
        headers: new Headers({ "Content-Type": "application/json" }),
      });

    const response = await PUT(
      new NextRequest("http://localhost/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Jane", email: "jane@email.com" }),
      }),
    );

    expect(response.status).toBe(200);
    expect(cookieSet).toHaveBeenCalledWith(
      "access_token",
      "renewed-access",
      expect.objectContaining({ httpOnly: true }),
    );
  });

  it("clears cookies and returns 401 when refresh fails", async () => {
    cookieGet.mockImplementation((name: string) => {
      if (name === "access_token") return { value: "expired-access" };
      if (name === "refresh_token") return { value: "revoked-refresh" };
      return undefined;
    });

    fetchMock
      .mockResolvedValueOnce({
        ok: false,
        status: 401,
        text: async () => JSON.stringify({ message: "Unauthorized" }),
        headers: new Headers({ "Content-Type": "application/json" }),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 401,
        text: async () => JSON.stringify({ message: "Revoked" }),
        headers: new Headers({ "Content-Type": "application/json" }),
      });

    const response = await PUT(
      new NextRequest("http://localhost/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Jane", email: "jane@email.com" }),
      }),
    );

    expect(response.status).toBe(401);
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
