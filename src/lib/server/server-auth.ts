import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

import { UserRouteMap, UserTypeEnum } from "@/lib/enums/user-type.enum";
import type { FetchAuth } from "@/lib/hooks/use-auth";
import {
  ACCESS_TOKEN_COOKIE,
  API_URL,
  REFRESH_TOKEN_COOKIE,
} from "@/lib/server/bff-auth";
import { LocaleOptions, LocaleType } from "@/lib/types/locale-type";
import { LoggedUser } from "@/lib/types/logged-user";

export type ServerAuthResult =
  | { status: "authenticated"; auth: FetchAuth }
  | { status: "needs_refresh" }
  | { status: "unauthenticated" };

function resolveLocale(raw: string | undefined): LocaleType {
  if (raw && (LocaleOptions as readonly string[]).includes(raw)) {
    return raw as LocaleType;
  }

  return "en";
}

/**
 * Fetches the authenticated user profile on the server using the HttpOnly
 * access_token cookie. Deduplicated per request via React.cache().
 *
 * When access_token is missing or expired (401) but refresh_token exists,
 * returns `needs_refresh` instead of rotating in an RSC (which cannot write
 * Set-Cookie headers) so the client BFF route handler can safely rotate tokens.
 */
export const getServerAuth = cache(async (): Promise<ServerAuthResult> => {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(ACCESS_TOKEN_COOKIE)?.value;
  const refreshToken = cookieStore.get(REFRESH_TOKEN_COOKIE)?.value;
  const locale = resolveLocale(cookieStore.get("locale")?.value);

  if (!accessToken && !refreshToken) {
    return { status: "unauthenticated" };
  }

  if (!accessToken) {
    return { status: "needs_refresh" };
  }

  try {
    const response = await fetch(`${API_URL}/profile`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      cache: "no-store",
    });

    if (response.ok) {
      const user = (await response.json()) as LoggedUser;
      return {
        status: "authenticated",
        auth: { user, locale },
      };
    }

    if (response.status === 401 && refreshToken) {
      return { status: "needs_refresh" };
    }

    return { status: "unauthenticated" };
  } catch {
    // Backend transient error or unreachable during SSR; let client fallback handle it
    return { status: "needs_refresh" };
  }
});

/**
 * Enforces RBAC on the server for a route group layout before rendering the page.
 * Reuses the per-request cached `getServerAuth()` result.
 */
export async function requireServerRole(
  allowedTypes: readonly UserTypeEnum[],
): Promise<FetchAuth | null> {
  const result = await getServerAuth();

  if (result.status === "unauthenticated") {
    redirect("/login");
  }

  if (result.status === "needs_refresh") {
    return null;
  }

  if (!allowedTypes.includes(result.auth.user.type)) {
    redirect(UserRouteMap.get(result.auth.user.type) ?? "/home");
  }

  return result.auth;
}

