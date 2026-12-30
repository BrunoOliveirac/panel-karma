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

const NULL_BODY_STATUSES = new Set([204, 205, 304]);

const PASSTHROUGH_RESPONSE_HEADERS = [
  "Content-Disposition",
  "Retry-After",
  "Cache-Control",
  "ETag",
] as const;

async function forwardToBackend(
  url: string,
  method: string,
  contentType: string | null,
  accept: string | null,
  accessToken: string | undefined,
  ip: string | null,
  body: ArrayBuffer | undefined,
): Promise<Response> {
  const headers = new Headers();

  if (contentType) headers.set("Content-Type", contentType);
  if (accept) headers.set("Accept", accept);
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
  if (ip) headers.set("X-Forwarded-For", ip);

  return fetch(url, {
    method,
    headers,
    body,
    cache: "no-store",
  });
}

function buildNextResponse(response: Response): NextResponse {
  const responseHeaders = new Headers();
  const isNullBodyStatus = NULL_BODY_STATUSES.has(response.status);
  const contentType = response.headers.get("Content-Type");

  if (contentType) {
    responseHeaders.set("Content-Type", contentType);
  } else if (!isNullBodyStatus) {
    responseHeaders.set("Content-Type", "application/json");
  }

  for (const header of PASSTHROUGH_RESPONSE_HEADERS) {
    const value = response.headers.get(header);
    if (value) responseHeaders.set(header, value);
  }

  const body = isNullBodyStatus ? null : response.body;

  return new NextResponse(body, {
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
  const accept = request.headers.get("Accept");
  const ip = browserIp(request);
  const hasBody = !["GET", "HEAD"].includes(request.method);
  const rawBody = hasBody ? await request.arrayBuffer() : undefined;
  const body = rawBody && rawBody.byteLength > 0 ? rawBody : undefined;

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
    accept,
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
        accept,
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
