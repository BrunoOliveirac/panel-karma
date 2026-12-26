import { createHash } from "node:crypto";
import type { cookies } from "next/headers";
import type { NextRequest } from "next/server";

export const ACCESS_TOKEN_COOKIE = "access_token";
export const REFRESH_TOKEN_COOKIE = "refresh_token";
export const LEGACY_TOKEN_COOKIE = "token";

export const API_URL =
  process.env.API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:8080";

export interface AuthTokensResponse {
  accessToken: string;
  refreshToken: string;
  accessTokenExpiresIn: number;
  refreshTokenExpiresIn: number;
}

type CookieStore = Awaited<ReturnType<typeof cookies>>;

interface CachedRefreshEntry {
  tokens: AuthTokensResponse;
  expiresAt: number;
}

const REFRESH_GRACE_MS = 3_000;
const inFlightRefreshes = new Map<string, Promise<AuthTokensResponse | null>>();
const recentRefreshes = new Map<string, CachedRefreshEntry>();

/**
 * Extracts a validated client IP literal from forwarded headers so the API
 * can rate-limit by the actual browser address.
 */
export function browserIp(request: NextRequest | Request): string | null {
  const forwarded = request.headers.get("x-forwarded-for");
  const candidate =
    forwarded?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    "";

  return isIp(candidate) ? candidate : null;
}

function isIp(value: string): boolean {
  if (!value || value.length > 64) return false;

  if (value.includes(":")) return /^[0-9a-fA-F:.]+$/.test(value);

  const parts = value.split(".");
  if (parts.length !== 4) return false;

  return parts.every((part) => {
    if (!/^\d{1,3}$/.test(part)) return false;
    const octet = Number(part);
    return octet >= 0 && octet <= 255;
  });
}

function isAuthTokensResponse(value: unknown): value is AuthTokensResponse {
  if (!value || typeof value !== "object") return false;

  const record = value as Record<string, unknown>;

  return (
    typeof record.accessToken === "string" &&
    record.accessToken.length > 0 &&
    typeof record.refreshToken === "string" &&
    record.refreshToken.length > 0 &&
    typeof record.accessTokenExpiresIn === "number" &&
    typeof record.refreshTokenExpiresIn === "number"
  );
}

/**
 * Persists both access and refresh tokens in HttpOnly cookies and removes
 * any legacy `token` cookie left from previous sessions.
 */
export function setAuthCookies(
  cookieStore: CookieStore,
  tokens: AuthTokensResponse,
): void {
  const secure = process.env.NODE_ENV === "production";

  cookieStore.set(ACCESS_TOKEN_COOKIE, tokens.accessToken, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    maxAge: tokens.accessTokenExpiresIn,
    secure,
  });

  cookieStore.set(REFRESH_TOKEN_COOKIE, tokens.refreshToken, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    maxAge: tokens.refreshTokenExpiresIn,
    secure,
  });

  if (typeof cookieStore.delete === "function") {
    cookieStore.delete({ name: LEGACY_TOKEN_COOKIE, path: "/" });
  }
}

/**
 * Clears all session cookies (current and legacy).
 */
export function clearAuthCookies(cookieStore: CookieStore): void {
  cookieStore.delete({ name: ACCESS_TOKEN_COOKIE, path: "/" });
  cookieStore.delete({ name: REFRESH_TOKEN_COOKIE, path: "/" });
  cookieStore.delete({ name: LEGACY_TOKEN_COOKIE, path: "/" });
}

function hashKey(refreshToken: string): string {
  return createHash("sha256").update(refreshToken).digest("hex");
}

function pruneExpiredCache(now: number): void {
  for (const [key, entry] of recentRefreshes.entries()) {
    if (entry.expiresAt <= now) {
      recentRefreshes.delete(key);
    }
  }
}

/**
 * Rotates a refresh token against the Spring Boot API using single-flight
 * deduplication so concurrent BFF requests share one rotation and never
 * trigger false-positive token reuse detection.
 */
export async function refreshSession(
  refreshToken: string,
  ip?: string | null,
): Promise<AuthTokensResponse | null> {
  const key = hashKey(refreshToken);
  const now = Date.now();
  pruneExpiredCache(now);

  const cached = recentRefreshes.get(key);
  if (cached && cached.expiresAt > now) {
    return cached.tokens;
  }

  const existing = inFlightRefreshes.get(key);
  if (existing) {
    return existing;
  }

  const promise = performRefresh(refreshToken, ip)
    .then((tokens) => {
      if (tokens) {
        recentRefreshes.set(key, {
          tokens,
          expiresAt: Date.now() + REFRESH_GRACE_MS,
        });
      }

      return tokens;
    })
    .finally(() => {
      inFlightRefreshes.delete(key);
    });

  inFlightRefreshes.set(key, promise);
  return promise;
}

async function performRefresh(
  refreshToken: string,
  ip?: string | null,
): Promise<AuthTokensResponse | null> {
  try {
    const headers = new Headers({ "Content-Type": "application/json" });
    if (ip) headers.set("X-Forwarded-For", ip);

    const response = await fetch(`${API_URL}/auth/refresh`, {
      method: "POST",
      headers,
      body: JSON.stringify({ refreshToken }),
      cache: "no-store",
    });

    if (!response.ok) {
      return null;
    }

    const data: unknown = await response.json();
    return isAuthTokensResponse(data) ? data : null;
  } catch {
    return null;
  }
}

/**
 * Resets internal single-flight caches. Intended strictly for unit tests.
 */
export function resetRefreshCacheForTests(): void {
  inFlightRefreshes.clear();
  recentRefreshes.clear();
}

