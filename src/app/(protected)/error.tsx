"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect } from "react";

interface ProtectedErrorProps {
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

export default function ProtectedError({
  error,
  retry,
  reset,
}: ProtectedErrorProps) {
  const t = useTranslations("error_pages");
  const digest = getErrorDigest(error);

  useEffect(() => {
    console.error(error);
  }, [error]);

  const handleRetry = () => {
    if (retry) retry();
    else reset?.();
  };

  return (
    <div className="flex flex-1 items-center justify-center p-4">
      <Card className="w-full max-w-md border-border/60 shadow-sm">
        <CardContent className="flex flex-col items-center gap-4 py-10 text-center">
          <div className="flex size-14 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <AlertTriangle className="size-7" aria-hidden="true" />
          </div>

          <div className="space-y-1.5">
            <h1 className="text-xl font-semibold tracking-tight">
              {t("error_title")}
            </h1>
            <p className="text-sm text-muted-foreground">
              {t("error_description")}
            </p>
            {digest && (
              <p className="font-mono text-xs text-muted-foreground/80">
                {digest}
              </p>
            )}
          </div>

          <div className="mt-2 flex items-center gap-2">
            <Button type="button" onClick={handleRetry}>
              <RotateCcw className="size-4" aria-hidden="true" />
              {t("try_again")}
            </Button>

            <Button asChild variant="outline">
              <Link href="/">{t("back_home")}</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
