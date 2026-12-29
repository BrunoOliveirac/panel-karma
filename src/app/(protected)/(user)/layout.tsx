import { UserTypeEnum } from "@/lib/enums/user-type.enum";
import { requireServerRole } from "@/lib/server/server-auth";

export default async function UserGroupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireServerRole([UserTypeEnum.USER]);
  return <>{children}</>;
}

