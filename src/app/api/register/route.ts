import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import {
  API_URL,
  AuthTokensResponse,
  browserIp,
  setAuthCookies,
} from "@/lib/server/bff-auth";

/**
 * Pure BFF registration handler: forwards sign-up data to Spring Boot,
 * persists the returned access and refresh tokens in HttpOnly cookies, and
 * never returns tokens to browser JavaScript.
 */
export async function POST(request: Request) {
  const body = await request.text();
  const headers = new Headers({
    "Content-Type": request.headers.get("Content-Type") || "application/json",
  });

  const ip = browserIp(request);
  if (ip) headers.set("X-Forwarded-For", ip);

  const response = await fetch(`${API_URL}/auth/register`, {
    method: "POST",
    headers,
    body,
    cache: "no-store",
  });

  if (!response.ok) {
    const errorBody = await response.text();
    const errorHeaders = new Headers({
      "Content-Type":
        response.headers.get("Content-Type") || "application/json",
    });

    const retryAfter = response.headers.get("Retry-After");
    if (retryAfter) errorHeaders.set("Retry-After", retryAfter);

    return new NextResponse(errorBody, {
      status: response.status,
      headers: errorHeaders,
    });
  }

  const tokens = (await response.json()) as AuthTokensResponse;
  const cookieStore = await cookies();
  setAuthCookies(cookieStore, tokens);

  return Response.json({ ok: true });
}

