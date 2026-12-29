"use client";

import SessionExpiredDialog from "@/components/global/session-expired-dialog/session-expired-dialog";
import Sidebar from "@/components/layout/sidebar";
import Topbar from "@/components/layout/topbar";
import { useAuthSession } from "@/lib/hooks/use-auth";
import { useInactivityLogout } from "@/lib/hooks/use-inactivity-logout";
import { SidebarItemMock } from "@/lib/mocks/sidebar-item.mock";
import { ModalProvider } from "@/lib/providers/modal-provider";
import { WebSocketProvider } from "@/lib/providers/websocket-provider";
import Image from "next/image";
import { usePathname } from "next/navigation";

export default function ProtectedShell({
  children,
}: {
  children: React.ReactNode;
}) {
  useInactivityLogout();
  const pathname = usePathname();
  const {
    isLoading,
    isError,
    data,
    sessionExpired,
    acknowledgeSessionExpired,
  } = useAuthSession();

  if (sessionExpired) {
    return <SessionExpiredDialog open onClose={acknowledgeSessionExpired} />;
  }

  const user = data?.user;

  const needsRedirect =
    !!user && !new SidebarItemMock().isAllowed(user.type, pathname);

  // Fallback loader only when SSR could not hydrate /profile (e.g. expired access_token
  // awaiting BFF refresh) or during a client-side unauthorized route redirect
  if (isLoading || isError || !user || needsRedirect) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Image
          alt="logo"
          width={100}
          height={100}
          loading="eager"
          unoptimized={true}
          src="/images/loading.gif"
        />
      </div>
    );
  }

  return (
    <WebSocketProvider>
      <div className="flex h-dvh p-2">
        <ModalProvider>
          <Sidebar />

          <div className="w-[calc(100%-3.5rem)]">
            <Topbar />

            <div className="flex flex-col flex-1 overflow-hidden px-4 md:px-8 max-h-[calc(100dvh-4.5rem)] h-full container mx-auto">
              {children}
            </div>
          </div>
        </ModalProvider>
      </div>
    </WebSocketProvider>
  );
}
