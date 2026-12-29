"use client";

import { useEffect } from "react";

interface GlobalErrorProps {
  error: unknown;
  retry?: () => void;
  reset?: () => void;
}

function getErrorDigest(error: unknown): string | null {
  if (
    error &&
    typeof error === "object" &&
    "digest" in error &&
    typeof (error as { digest?: unknown }).digest === "string"
  ) {
    return (error as { digest: string }).digest;
  }

  return null;
}

export default function GlobalError({ error, retry, reset }: GlobalErrorProps) {
  const digest = getErrorDigest(error);

  useEffect(() => {
    console.error(error);
  }, [error]);

  const handleRetry = () => {
    if (retry) retry();
    else reset?.();
  };

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "1rem",
          fontFamily:
            'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
          backgroundColor: "Canvas",
          color: "CanvasText",
          colorScheme: "light dark",
        }}
      >
        <title>Something went wrong | Karma</title>
        <main
          style={{
            width: "100%",
            maxWidth: "28rem",
            padding: "2rem",
            borderRadius: "0.75rem",
            border: "1px solid color-mix(in srgb, CanvasText 15%, transparent)",
            textAlign: "center",
          }}
        >
          <h1 style={{ fontSize: "1.25rem", fontWeight: 600, margin: 0 }}>
            Something went wrong
          </h1>
          <p
            style={{
              marginTop: "0.75rem",
              fontSize: "0.875rem",
              opacity: 0.75,
              lineHeight: 1.5,
            }}
          >
            An unexpected error occurred while loading the application. Please
            try again.
          </p>
          {digest && (
            <p
              style={{
                marginTop: "0.5rem",
                fontSize: "0.75rem",
                opacity: 0.6,
                fontFamily: "monospace",
              }}
            >
              Error ID: {digest}
            </p>
          )}
          <button
            type="button"
            onClick={handleRetry}
            style={{
              marginTop: "1.5rem",
              padding: "0.5rem 1.25rem",
              borderRadius: "0.375rem",
              border: "none",
              backgroundColor: "#7c79d4",
              color: "#ffffff",
              fontSize: "0.875rem",
              fontWeight: 500,
              cursor: "pointer",
            }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
