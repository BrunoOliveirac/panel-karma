import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { redirect } from "next/navigation";

import type { FetchAuth } from "@/lib/hooks/use-auth";
import { createQueryClient } from "@/lib/queries/query-client";
import { authKeys } from "@/lib/queries/query-keys";
import { getServerAuth } from "@/lib/server/server-auth";
import ProtectedShell from "./protected-shell";

export default async function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const result = await getServerAuth();

  if (result.status === "unauthenticated") {
    redirect("/login");
  }

  const queryClient = createQueryClient();

  if (result.status === "authenticated") {
    queryClient.setQueryData<FetchAuth>(authKeys.all, result.auth);
  }

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <ProtectedShell>{children}</ProtectedShell>
    </HydrationBoundary>
  );
}
