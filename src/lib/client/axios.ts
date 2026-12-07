import { QueryClient } from "@tanstack/react-query";
import axios from "axios";

import { stripHtmlDeep } from "@/lib/utils/sanitize-html";

const queryClient = new QueryClient();

export const api = axios.create({
  baseURL: "/api/backend",
  headers: { "Content-Type": "application/json" },
});

const RAW_MEDIA_KEYS = new Set(["avatar", "cover", "image", "audio"]);

api.interceptors.request.use((config) => {
  if (config.data && !(config.data instanceof FormData)) {
    const payload = config.data;

    if (
      typeof payload === "object" &&
      payload !== null &&
      !Array.isArray(payload)
    ) {
      const record = payload as Record<string, unknown>;
      const preserved: Record<string, unknown> = {};
      const rest: Record<string, unknown> = {};

      for (const [key, value] of Object.entries(record)) {
        if (RAW_MEDIA_KEYS.has(key)) {
          preserved[key] = value;
        } else {
          rest[key] = value;
        }
      }

      config.data = { ...stripHtmlDeep(rest), ...preserved };
    } else {
      config.data = stripHtmlDeep(payload);
    }
  }

  if (config.params) config.params = stripHtmlDeep(config.params);
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const status = error.response?.status;
    const requestUrl = String(error.config?.url ?? "");
    const isAuthAttempt =
      requestUrl.includes("/auth/login") ||
      requestUrl.includes("/auth/register");

    // Login/register 401s are handled by the form; do not force a session reset.
    if (status === 401 && !isAuthAttempt) {
      queryClient.clear();

      await fetch("/api/logout", {
        method: "POST",
        credentials: "include",
      });

      window.location.href = "/login";
    }

    return Promise.reject(error);
  },
);
