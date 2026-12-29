import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { FileQuestion } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";

export default async function NotFound() {
  const t = await getTranslations("error_pages");

  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <Card className="w-full max-w-md border-border/60 shadow-sm">
        <CardContent className="flex flex-col items-center gap-4 py-10 text-center">
          <div className="flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary">
            <FileQuestion className="size-7" aria-hidden="true" />
          </div>

          <div className="space-y-1.5">
            <p className="text-sm font-semibold tracking-wider text-primary">
              404
            </p>
            <h1 className="text-xl font-semibold tracking-tight">
              {t("not_found_title")}
            </h1>
            <p className="text-sm text-muted-foreground">
              {t("not_found_description")}
            </p>
          </div>

          <Button asChild className="mt-2">
            <Link href="/">{t("back_home")}</Link>
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}

