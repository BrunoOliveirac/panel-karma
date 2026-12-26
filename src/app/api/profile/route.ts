import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

import {
  ACCESS_TOKEN_COOKIE,
  API_URL,
  AuthTokensResponse,
  browserIp,
  clearAuthCookies,
  REFRESH_TOKEN_COOKIE,
  refreshSession,
  setAuthCookies,
} from "@/lib/server/bff-auth";

interface BackendProfilePayload {
  tokens?: AuthTokensResponse | null;
  [key: string]: unknown;
}

async function sendProfileUpdate(
  body: string,
  contentType: string,
  accessToken: string | undefined,
  ip: string | null,
): Promise<Response> {
  const headers = new Headers({ "Content-Type": contentType });
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
  if (ip) headers.set("X-Forwarded-For", ip);

  return fetch(`${API_URL}/profile`, {
    method: "PUT",
    headers,
    body,
    cache: "no-store",
  });
}

/**
 * Pure BFF profile update handler: proxies `PUT /profile`, refreshes an
 * expired access token transparently when needed, rotates HttpOnly cookies if
 * credentials changed, and strips `tokens` from the response body.
 */
export async function PUT(request: NextRequest) {
  const cookieStore = await cookies();
  let accessToken = cookieStore.get(ACCESS_TOKEN_COOKIE)?.value;
  const refreshToken = cookieStore.get(REFRESH_TOKEN_COOKIE)?.value;
  const ip = browserIp(request);

  const body = await request.text();
  const contentType =
    request.headers.get("Content-Type") || "application/json";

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

  let response = await sendProfileUpdate(body, contentType, accessToken, ip);

  if (response.status === 401 && refreshToken && !refreshed) {
    const renewed = await refreshSession(refreshToken, ip);

    if (renewed) {
      setAuthCookies(cookieStore, renewed);
      response = await sendProfileUpdate(
        body,
        contentType,
        renewed.accessToken,
        ip,
      );
    } else {
      clearAuthCookies(cookieStore);
    }
  }

  if (!response.ok) {
    const errorBody = await response.text();
    return new NextResponse(errorBody, {
      status: response.status,
      headers: {
        "Content-Type":
          response.headers.get("Content-Type") || "application/json",
      },
    });
  }

  const payload = (await response.json()) as BackendProfilePayload;
  const { tokens, ...profile } = payload;

  if (tokens) {
    setAuthCookies(cookieStore, tokens);
  }

  return NextResponse.json(profile, { status: response.status });
}

