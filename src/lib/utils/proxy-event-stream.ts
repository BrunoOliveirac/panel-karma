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

async function openEventStream(
  path: string,
  accessToken: string,
  signal: AbortSignal,
): Promise<Response> {
  return fetch(`${API_URL}${path}`, {
    headers: {
      Accept: "text/event-stream",
      Authorization: `Bearer ${accessToken}`,
    },
    cache: "no-store",
    signal,
  });
}

/**
 * Proxies an authenticated Server-Sent Events stream from Spring Boot,
 * transparently refreshing the access token when expired or missing.
 */
export async function proxyEventStream(
  request: NextRequest,
  path: string,
): Promise<NextResponse> {
  const cookieStore = await cookies();
  let accessToken = cookieStore.get(ACCESS_TOKEN_COOKIE)?.value;
  const refreshToken = cookieStore.get(REFRESH_TOKEN_COOKIE)?.value;
  const ip = browserIp(request);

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

  if (!accessToken) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  let response = await openEventStream(path, accessToken, request.signal);

  if (response.status === 401 && refreshToken && !refreshed) {
    const renewed = await refreshSession(refreshToken, ip);

    if (renewed) {
      setAuthCookies(cookieStore, renewed);
      response = await openEventStream(
        path,
        renewed.accessToken,
        request.signal,
      );
    } else {
      clearAuthCookies(cookieStore);
    }
  }

  if (!response.ok || !response.body) {
    return new NextResponse(response.body, {
      status: response.status,
      headers: {
        "Content-Type":
          response.headers.get("Content-Type") || "application/json",
      },
    });
  }

  return new NextResponse(response.body, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
