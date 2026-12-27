/**
 * @jest-environment node
 */
import { NextRequest } from "next/server";
import { resetRefreshCacheForTests } from "@/lib/server/bff-auth";
import { proxyEventStream } from "./proxy-event-stream";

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

describe("proxyEventStream", () => {
  const fetchMock = jest.fn();

  beforeEach(() => {
    resetRefreshCacheForTests();
    cookieGet.mockReset();
    cookieSet.mockReset();
    cookieDelete.mockReset();
    fetchMock.mockReset();
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  it("returns 401 when there is no session token", async () => {
    cookieGet.mockReturnValue(undefined);

    const response = await proxyEventStream(
      new NextRequest("http://localhost/api/tickets/stream"),
      "/tickets/stream",
    );

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({ message: "Unauthorized" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("proxies a successful SSE stream using access_token", async () => {
    cookieGet.mockImplementation((name: string) =>
      name === "access_token" ? { value: "jwt-token" } : undefined,
    );
    const body = new ReadableStream();
    fetchMock.mockResolvedValue({
      ok: true,
      body,
      status: 200,
      headers: new Headers({ "Content-Type": "text/event-stream" }),
    });

    const response = await proxyEventStream(
      new NextRequest("http://localhost/api/tickets/stream"),
      "/tickets/stream",
    );

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/tickets\/stream$/),
      expect.objectContaining({
        headers: expect.objectContaining({
          Accept: "text/event-stream",
          Authorization: "Bearer jwt-token",
        }),
        cache: "no-store",
      }),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("text/event-stream");
    expect(response.headers.get("Cache-Control")).toBe("no-cache, no-transform");
    expect(response.headers.get("Connection")).toBe("keep-alive");
    expect(response.headers.get("X-Accel-Buffering")).toBe("no");
  });

  it("transparently refreshes on 401 and opens the stream", async () => {
    cookieGet.mockImplementation((name: string) => {
      if (name === "access_token") return { value: "expired-jwt" };
      if (name === "refresh_token") return { value: "valid-refresh" };
      return undefined;
    });

    const body = new ReadableStream();
    fetchMock
      .mockResolvedValueOnce({
        ok: false,
        body: null,
        status: 401,
        headers: new Headers({ "Content-Type": "application/json" }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          accessToken: "fresh-jwt",
          refreshToken: "fresh-refresh",
          accessTokenExpiresIn: 900,
          refreshTokenExpiresIn: 1209600,
        }),
        headers: new Headers({ "Content-Type": "application/json" }),
      })
      .mockResolvedValueOnce({
        ok: true,
        body,
        status: 200,
        headers: new Headers({ "Content-Type": "text/event-stream" }),
      });

    const response = await proxyEventStream(
      new NextRequest("http://localhost/api/tickets/stream"),
      "/tickets/stream",
    );

    expect(response.status).toBe(200);
    expect(cookieSet).toHaveBeenCalledWith(
      "access_token",
      "fresh-jwt",
      expect.objectContaining({ httpOnly: true }),
    );
  });

  it("forwards an upstream error response", async () => {
    cookieGet.mockImplementation((name: string) =>
      name === "access_token" ? { value: "jwt-token" } : undefined,
    );
    fetchMock.mockResolvedValue({
      ok: false,
      body: null,
      status: 503,
      headers: new Headers({ "Content-Type": "application/json" }),
    });

    const response = await proxyEventStream(
      new NextRequest("http://localhost/api/notifications/stream"),
      "/notifications/stream",
    );

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/notifications\/stream$/),
      expect.anything(),
    );
    expect(response.status).toBe(503);
    expect(response.headers.get("Content-Type")).toBe("application/json");
  });
});
