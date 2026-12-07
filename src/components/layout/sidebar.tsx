import { useAuth } from "@/lib/hooks/use-auth";
import { useLocale } from "@/lib/hooks/use-locale";
import { useLogout } from "@/lib/hooks/use-logout";
import { SidebarItemMock } from "@/lib/mocks/sidebar-item.mock";
import { useModal } from "@/lib/providers/modal-provider";
import { useChatStore } from "@/lib/store/use-chat-store";
import { LocaleOptions, LocaleType } from "@/lib/types/locale-type";
import { cn } from "@/lib/utils/cn";
import Cookies from "js-cookie";
import { CircleQuestionMark, LogOut } from "lucide-react";
import { useTranslations } from "next-intl";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip";
import StartSupportModal from "./start-support-modal";
import { UserTypeEnum } from "@/lib/enums/user-type.enum";

export default function Sidebar() {
  const router = useRouter();
  const logout = useLogout();
  const pathname = usePathname();
  const languages = LocaleOptions;
  const { openModal } = useModal();
  const { data, refetch } = useAuth();
  const t = useTranslations("sidebar");
  const { changeLocale } = useLocale();
  const sidebarItems = new SidebarItemMock().get(data!.user!.type);
  const unreadChatsCount = useChatStore((state) => state.unreadChatsCount);
  const [selectedLocale, setSelectedLocale] = useState(data?.locale);

  /**
   * Change the language of the application.
   * @param locale The locale to change to.
   */
  const changeLanguage = (locale: LocaleType) => {
    setSelectedLocale(locale);
    changeLocale(locale);
    Cookies.set("locale", locale);
    refetch();
  };

  const handleStartSupport = async () => {
    const isCreated = (await openModal(StartSupportModal)) as boolean;
    if (!isCreated) return;
  };

  return (
    <aside className="flex flex-1 flex-col justify-between items-center gap-4 min-w-12 py-4 bg-[#7c79d429] rounded-4xl">
      <div className="w-full">
        <button
          onClick={() => router.push("/")}
          className="flex items-center mx-auto"
        >
          <Image
            alt="Logo"
            width={25}
            height={24}
            src="/images/logo-icon.svg"
          />
        </button>

        <div className="flex w-full flex-col items-center gap-4 overflow-y-auto h-[calc(100dvh-184px)] pt-6 px-2">
          {sidebarItems.map((sidebarItem) => (
            <Tooltip key={sidebarItem.name}>
              <TooltipTrigger asChild>
                <Link
                  key={sidebarItem.name}
                  href={sidebarItem.path}
                  className={cn(
                    "text-primary hover:scale-125 hover:text-(--active-primary) transition-transform relative",
                    pathname === sidebarItem.path && "text-(--active-primary)",
                  )}
                >
                  <sidebarItem.icon size={20} />

                  {sidebarItem.name === "chat" && unreadChatsCount > 0 ? (
                    <span
                      data-slot="chat-unread-badge"
                      className="pointer-events-none absolute -top-1.5 -right-2 bg-primary min-w-4.5 h-4.5 px-1 text-white rounded-full flex items-center justify-center text-[10px] font-semibold leading-none"
                    >
                      {unreadChatsCount > 99 ? "99+" : unreadChatsCount}
                    </span>
                  ) : null}
                </Link>
              </TooltipTrigger>

              <TooltipContent side="right">
                <p>{t(sidebarItem.name)}</p>
              </TooltipContent>
            </Tooltip>
          ))}
        </div>
      </div>

      <div className="flex flex-col justify-center items-center gap-6">
        {data!.user!.type !== UserTypeEnum.SUPPORT && (
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                data-slot="start-support"
                onClick={handleStartSupport}
                className="text-primary hover:scale-125 hover:text-(--active-primary) transition-transform"
              >
                <CircleQuestionMark size={20} />
              </button>
            </TooltipTrigger>

            <TooltipContent side="right">
              <p>{t("start_support")}</p>
            </TooltipContent>
          </Tooltip>
        )}

        <Popover>
          <PopoverTrigger asChild>
            <button key={selectedLocale}>
              <Image
                width={20}
                height={13}
                alt={`${selectedLocale} flag`}
                src={`/images/flags/${selectedLocale}.svg`}
              />
            </button>
          </PopoverTrigger>

          <PopoverContent side="right">
            <div className="flex gap-4">
              {languages.map((language) => (
                <button key={language}>
                  <Image
                    width={20}
                    height={13}
                    alt={`${language} flag`}
                    src={`/images/flags/${language}.svg`}
                    onClick={() => changeLanguage(language)}
                  />
                </button>
              ))}
            </div>
          </PopoverContent>
        </Popover>
        <Tooltip>
          <TooltipTrigger asChild>
            <button data-slot="logout" onClick={() => logout()}>
              <LogOut className="text-primary" size={20} />
            </button>
          </TooltipTrigger>

          <TooltipContent side="right">
            <p>{t("logout")}</p>
          </TooltipContent>
        </Tooltip>
      </div>
    </aside>
  );
}
