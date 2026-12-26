import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

import {
  ACCESS_TOKEN_COOKIE,
  API_URL,
  browserIp,
  clearAuthCookies,
  REFRESH_TOKEN_COOKIE,
  refreshSession,
  setAuthCookies,
} from "@/lib/server/bff-auth";

async function forwardToBackend(
  url: string,
  method: string,
  contentType: string | null,
  accessToken: string | undefined,
  ip: string | null,
  body: string | undefined,
): Promise<Response> {
  const headers = new Headers();

  if (contentType) headers.set("Content-Type", contentType);
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
  if (ip) headers.set("X-Forwarded-For", ip);

  return fetch(url, {
    method,
    headers,
    body,
    cache: "no-store",
  });
}

async function buildNextResponse(response: Response): Promise<NextResponse> {
  const responseBody = await response.text();
  const responseHeaders = new Headers();

  responseHeaders.set(
    "Content-Type",
    response.headers.get("Content-Type") || "application/json",
  );

  const retryAfter = response.headers.get("Retry-After");
  if (retryAfter) responseHeaders.set("Retry-After", retryAfter);

  return new NextResponse(responseBody, {
    status: response.status,
    headers: responseHeaders,
  });
}

async function proxyRequest(
  request: NextRequest,
  path: string[],
): Promise<NextResponse> {
  const cookieStore = await cookies();
  let accessToken = cookieStore.get(ACCESS_TOKEN_COOKIE)?.value;
  const refreshToken = cookieStore.get(REFRESH_TOKEN_COOKIE)?.value;
  const targetPath = path.join("/");
  const url = `${API_URL}/${targetPath}${request.nextUrl.search}`;

  const contentType = request.headers.get("Content-Type");
  const ip = browserIp(request);
  const hasBody = !["GET", "HEAD"].includes(request.method);
  const body = hasBody ? await request.text() : undefined;

  let refreshed = false;

  if (!accessToken && refreshToken) {
    const renewed = await refreshSession(refreshToken, ip);
    refreshed = true;

    if (renewed) {
      setAuthCookies(cookieStore, renewed);
      accessToken = renewed.accessToken;
    } else {
      clearAuthCookies(cookieStore);
    }
  }

  let response = await forwardToBackend(
    url,
    request.method,
    contentType,
    accessToken,
    ip,
    body,
  );

  if (response.status === 401 && refreshToken && !refreshed) {
    const renewed = await refreshSession(refreshToken, ip);

    if (renewed) {
      setAuthCookies(cookieStore, renewed);
      response = await forwardToBackend(
        url,
        request.method,
        contentType,
        renewed.accessToken,
        ip,
        body,
      );
    } else {
      clearAuthCookies(cookieStore);
    }
  }

  return buildNextResponse(response);
}

type RouteContext = { params: Promise<{ path: string[] }> };

export async function GET(request: NextRequest, context: RouteContext) {
  const { path } = await context.params;
  return proxyRequest(request, path);
}

export async function POST(request: NextRequest, context: RouteContext) {
  const { path } = await context.params;
  return proxyRequest(request, path);
}

export async function PUT(request: NextRequest, context: RouteContext) {
  const { path } = await context.params;
  return proxyRequest(request, path);
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const { path } = await context.params;
  return proxyRequest(request, path);
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const { path } = await context.params;
  return proxyRequest(request, path);
}
