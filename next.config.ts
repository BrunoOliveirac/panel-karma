import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import dotenv from "dotenv";
import path from "path";

// Support staging environment in Next.js
if (process.env.APP_ENV === "staging") {
  dotenv.config({ path: path.resolve(process.cwd(), ".env.staging.local"), override: true });
  dotenv.config({ path: path.resolve(process.cwd(), ".env.staging"), override: true });
}

const isDev = process.env.NODE_ENV === "development";

function buildConnectSrc(): string {
  const sources = ["'self'", "ws:", "wss:"];
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;

  if (apiUrl) {
    try {
      sources.push(new URL(apiUrl).origin);
    } catch {
      // Ignore malformed env values and keep default origins
    }
  }

  return sources.join(" ");
}

const cspReportOnly = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src ${buildConnectSrc()}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), browsing-topics=()",
  },
  {
    key: "Content-Security-Policy-Report-Only",
    value: cspReportOnly,
  },
];

function buildImageRemotePatterns(): NonNullable<
  NextConfig["images"]
>["remotePatterns"] {
  const patterns: NonNullable<NextConfig["images"]>["remotePatterns"] = [];
  const seen = new Set<string>();

  for (const rawUrl of [process.env.NEXT_PUBLIC_API_URL, process.env.API_URL]) {
    if (!rawUrl) continue;

    try {
      const parsed = new URL(rawUrl);
      const protocol = parsed.protocol.replace(":", "");
      if (protocol !== "http" && protocol !== "https") continue;

      const key = `${protocol}://${parsed.hostname}:${parsed.port}`;
      if (seen.has(key)) continue;
      seen.add(key);

      patterns.push({
        protocol,
        hostname: parsed.hostname,
        ...(parsed.port ? { port: parsed.port } : {}),
      });
    } catch {
      // Ignore malformed env values
    }
  }

  return patterns;
}

const nextConfig: NextConfig = {
  /* config options here */
  reactStrictMode: true,
  output: "standalone",
  images: {
    remotePatterns: buildImageRemotePatterns(),
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
    ];
  },
};

const withNextIntl = createNextIntlPlugin();
export default withNextIntl(nextConfig);
