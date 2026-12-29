import { UserTypeEnum } from "@/lib/enums/user-type.enum";
import { requireServerRole } from "@/lib/server/server-auth";

export default async function UserMemberSupportGroupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireServerRole([
    UserTypeEnum.USER,
    UserTypeEnum.MEMBER,
    UserTypeEnum.SUPPORT,
  ]);

  return <>{children}</>;
}
