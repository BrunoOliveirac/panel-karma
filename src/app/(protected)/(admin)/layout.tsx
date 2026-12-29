import { UserTypeEnum } from "@/lib/enums/user-type.enum";
import { requireServerRole } from "@/lib/server/server-auth";

export default async function AdminGroupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireServerRole([UserTypeEnum.ADMIN]);
  return <>{children}</>;
}

