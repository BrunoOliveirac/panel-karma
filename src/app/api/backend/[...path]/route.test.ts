/**
 * @jest-environment node
 */
import { NextRequest } from "next/server";
import { resetRefreshCacheForTests } from "@/lib/server/bff-auth";
import { DELETE, GET, PATCH, POST, PUT } from "./route";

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

function jsonResponse(
  body: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...extraHeaders },
  });
}

describe("backend proxy", () => {
  const fetchMock = jest.fn();

  beforeEach(() => {
    resetRefreshCacheForTests();
    cookieGet.mockReset();
    cookieSet.mockReset();
    cookieDelete.mockReset();
    fetchMock.mockReset();

    cookieGet.mockImplementation((name: string) => {
      if (name === "access_token") return { value: "jwt-token" };
      if (name === "refresh_token") return { value: "refresh-token" };
      return undefined;
    });

    fetchMock.mockImplementation(async () => jsonResponse({ ok: true }));
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  const context = {
    params: Promise.resolve({ path: ["clients", "list", "01"] }),
  };

  it("forwards GET requests without a body and with the access_token", async () => {
    const request = new NextRequest(
      "http://localhost/api/backend/clients/list/01?query=jane",
    );

    const response = await GET(request, context);

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/clients\/list\/01\?query=jane$/),
      expect.objectContaining({
        method: "GET",
        body: undefined,
        headers: expect.any(Headers),
      }),
    );

    const [, init] = fetchMock.mock.calls[0];
    expect(init.headers.get("Authorization")).toBe("Bearer jwt-token");
    expect(init.headers.get("X-Forwarded-For")).toBeNull();
    await expect(response.json()).resolves.toEqual({ ok: true });
  });

  it("transparently refreshes and retries when Spring Boot returns 401", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ message: "Unauthorized" }, 401))
      .mockResolvedValueOnce(
        jsonResponse({
          accessToken: "new-access-jwt",
          refreshToken: "new-refresh-token",
          accessTokenExpiresIn: 900,
          refreshTokenExpiresIn: 1209600,
        }),
      )
      .mockResolvedValueOnce(jsonResponse({ items: [1, 2] }));

    const response = await GET(
      new NextRequest("http://localhost/api/backend/clients/list/01"),
      context,
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ items: [1, 2] });
    expect(cookieSet).toHaveBeenCalledWith(
      "access_token",
      "new-access-jwt",
      expect.objectContaining({ httpOnly: true }),
    );
    expect(cookieSet).toHaveBeenCalledWith(
      "refresh_token",
      "new-refresh-token",
      expect.objectContaining({ httpOnly: true }),
    );
  });

  it("proactively refreshes when access_token is missing and refresh_token is present", async () => {
    cookieGet.mockImplementation((name: string) =>
      name === "refresh_token" ? { value: "refresh-only" } : undefined,
    );

    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({
          accessToken: "renewed-access",
          refreshToken: "renewed-refresh",
          accessTokenExpiresIn: 900,
          refreshTokenExpiresIn: 1209600,
        }),
      )
      .mockResolvedValueOnce(jsonResponse({ ok: true }));

    const response = await GET(
      new NextRequest("http://localhost/api/backend/clients/list/01"),
      context,
    );

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/auth\/refresh$/);
    expect(fetchMock.mock.calls[1][1].headers.get("Authorization")).toBe(
      "Bearer renewed-access",
    );
  });

  it("clears cookies when refresh fails after 401", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ message: "Unauthorized" }, 401))
      .mockResolvedValueOnce(
        jsonResponse({ message: "Invalid refresh token" }, 401),
      );

    const response = await GET(
      new NextRequest("http://localhost/api/backend/clients/list/01"),
      context,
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

  it("deduplicates concurrent refresh calls with single-flight", async () => {
    cookieGet.mockImplementation((name: string) =>
      name === "refresh_token" ? { value: "shared-refresh" } : undefined,
    );

    let refreshCount = 0;

    fetchMock.mockImplementation(async (url: string) => {
      if (url.endsWith("/auth/refresh")) {
        refreshCount += 1;
        await new Promise((resolve) => setTimeout(resolve, 10));
        return jsonResponse({
          accessToken: "single-flight-access",
          refreshToken: "single-flight-refresh",
          accessTokenExpiresIn: 900,
          refreshTokenExpiresIn: 1209600,
        });
      }

      return jsonResponse({ ok: true });
    });

    const [res1, res2] = await Promise.all([
      GET(
        new NextRequest("http://localhost/api/backend/clients/list/01"),
        context,
      ),
      GET(
        new NextRequest("http://localhost/api/backend/clients/list/01"),
        context,
      ),
    ]);

    expect(res1.status).toBe(200);
    expect(res2.status).toBe(200);
    expect(refreshCount).toBe(1);
  });

  it("forwards the browser IP from the first forwarded address", async () => {
    const request = new NextRequest("http://localhost/api/backend/clients", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": "198.51.100.10, 10.0.0.8",
      },
      body: JSON.stringify({ name: "Jane" }),
    });

    await POST(request, {
      params: Promise.resolve({ path: ["clients"] }),
    });

    const [, init] = fetchMock.mock.calls[0];
    expect(init.headers.get("X-Forwarded-For")).toBe("198.51.100.10");
  });

  it("does not forward a non-IP client address", async () => {
    const request = new NextRequest("http://localhost/api/backend/clients", {
      method: "POST",
      headers: { "x-forwarded-for": "not-an-ip" },
      body: "{}",
    });

    await POST(request, {
      params: Promise.resolve({ path: ["clients"] }),
    });

    const [, init] = fetchMock.mock.calls[0];
    expect(init.headers.get("X-Forwarded-For")).toBeNull();
  });

  it("copies Retry-After from a rate-limited API response", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        {
          code: "RATE_LIMIT",
          detail: "Too many requests. Try again later.",
        },
        429,
        { "Retry-After": "30" },
      ),
    );

    const response = await POST(
      new NextRequest("http://localhost/api/backend/clients", {
        method: "POST",
        body: "{}",
      }),
      { params: Promise.resolve({ path: ["clients"] }) },
    );

    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("30");
  });

  it("preserves binary upload bytes and multipart boundary across 401 retry", async () => {
    const binaryPayload = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0xff, 0x00, 0xfe, 0x80,
    ]);
    const contentType = "multipart/form-data; boundary=----KarmaBoundary123";

    fetchMock
      .mockResolvedValueOnce(jsonResponse({ message: "Unauthorized" }, 401))
      .mockResolvedValueOnce(
        jsonResponse({
          accessToken: "refreshed-access",
          refreshToken: "refreshed-refresh",
          accessTokenExpiresIn: 900,
          refreshTokenExpiresIn: 1209600,
        }),
      )
      .mockResolvedValueOnce(jsonResponse({ uploaded: true }, 201));

    const request = new NextRequest("http://localhost/api/backend/files", {
      method: "POST",
      headers: { "Content-Type": contentType },
      body: binaryPayload,
    });

    const response = await POST(request, {
      params: Promise.resolve({ path: ["files"] }),
    });

    expect(response.status).toBe(201);
    await expect(response.json()).resolves.toEqual({ uploaded: true });

    const firstAttemptInit = fetchMock.mock.calls[0][1];
    const retryAttemptInit = fetchMock.mock.calls[2][1];

    expect(firstAttemptInit.headers.get("Content-Type")).toBe(contentType);
    expect(retryAttemptInit.headers.get("Content-Type")).toBe(contentType);
    expect(new Uint8Array(firstAttemptInit.body as ArrayBuffer)).toEqual(
      binaryPayload,
    );
    expect(new Uint8Array(retryAttemptInit.body as ArrayBuffer)).toEqual(
      binaryPayload,
    );
  });

  it("streams binary downloads while preserving Content-Type and Content-Disposition", async () => {
    const pdfBytes = new Uint8Array([
      0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37, 0xff, 0x00, 0xab, 0xcd,
    ]);

    fetchMock.mockResolvedValueOnce(
      new Response(pdfBytes, {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": 'attachment; filename="report.pdf"',
          "Cache-Control": "private, max-age=60",
        },
      }),
    );

    const response = await GET(
      new NextRequest("http://localhost/api/backend/reports/1"),
      { params: Promise.resolve({ path: ["reports", "1"] }) },
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("application/pdf");
    expect(response.headers.get("Content-Disposition")).toBe(
      'attachment; filename="report.pdf"',
    );
    expect(response.headers.get("Cache-Control")).toBe("private, max-age=60");
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(pdfBytes);
  });

  it("handles 204 No Content responses without throwing", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));

    const response = await DELETE(
      new NextRequest("http://localhost/api/backend/x", { method: "DELETE" }),
      { params: Promise.resolve({ path: ["x"] }) },
    );

    expect(response.status).toBe(204);
    expect(response.body).toBeNull();
  });

  it("exposes PUT, PATCH and DELETE helpers", async () => {
    const request = new NextRequest("http://localhost/api/backend/x", {
      method: "PUT",
      body: "{}",
    });
    const emptyContext = { params: Promise.resolve({ path: ["x"] }) };

    await PUT(request, emptyContext);
    await PATCH(
      new NextRequest("http://localhost/api/backend/x", {
        method: "PATCH",
        body: "{}",
      }),
      emptyContext,
    );
    await DELETE(
      new NextRequest("http://localhost/api/backend/x", { method: "DELETE" }),
      emptyContext,
    );

    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
