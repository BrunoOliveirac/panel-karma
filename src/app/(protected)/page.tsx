import { redirect } from "next/navigation";

import { UserRouteMap } from "@/lib/enums/user-type.enum";
import { getServerAuth } from "@/lib/server/server-auth";

export default async function Page() {
  const result = await getServerAuth();

  if (result.status === "unauthenticated") {
    redirect("/login");
  }

  if (result.status === "authenticated") {
    redirect(UserRouteMap.get(result.auth.user.type) ?? "/home");
  }

  return null;
}
