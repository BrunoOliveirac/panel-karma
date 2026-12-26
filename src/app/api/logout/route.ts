import { cookies } from "next/headers";

import {
  ACCESS_TOKEN_COOKIE,
  API_URL,
  clearAuthCookies,
  REFRESH_TOKEN_COOKIE,
} from "@/lib/server/bff-auth";

/**
 * Best-effort server-side logout: revokes the current access token and
 * refresh token family in Spring Boot, then clears all session cookies.
 */
export async function POST() {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(ACCESS_TOKEN_COOKIE)?.value;
  const refreshToken = cookieStore.get(REFRESH_TOKEN_COOKIE)?.value;

  if (accessToken || refreshToken) {
    try {
      const headers = new Headers({ "Content-Type": "application/json" });
      if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);

      await fetch(`${API_URL}/auth/logout`, {
        method: "POST",
        headers,
        body: JSON.stringify(refreshToken ? { refreshToken } : {}),
        cache: "no-store",
        signal: AbortSignal.timeout(3_000),
      });
    } catch {
      // Best-effort server-side revoke; cookies are cleared regardless.
    }
  }

  clearAuthCookies(cookieStore);
  return Response.json({ ok: true });
}
