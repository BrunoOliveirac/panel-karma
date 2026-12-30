"use client";

import PaginationControls from "@/components/global/pagination-controls/pagination-controls";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Spinner } from "@/components/ui/spinner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Support } from "@/lib/models/support";
import { useModal } from "@/lib/providers/modal-provider";
import {
  useDeleteSupportMutation,
  useSupportsQuery,
  useToggleSupportStatusMutation,
} from "@/lib/queries/supports.queries";
import { SupportService } from "@/lib/services/support.service";
import { useTitle } from "@/lib/store/use-title-store";
import { KeyRound, Lock, Pencil, Search, Trash, Unlock } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import Swal from "sweetalert2";
import { useDebounce } from "use-debounce";
import ChangePassword, {
  ChangePasswordProps,
} from "@/components/global/change-password/change-password";
import UpsertSupport from "../_upsert-support/upsert-support";

export default function ListSupports() {
  const pageSize = 10;
  const router = useRouter();
  const format = useFormatter();
  const { openModal } = useModal();
  const handledDeepLinkRef = useRef<string | null>(null);
  const isModalOpenRef = useRef(false);
  const [page, setPage] = useState(1);
  const searchParams = useSearchParams();
  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebounce(search, 300);
  const t = useTranslations("list_supports");
  const sharedT = useTranslations("shared");
  const setTitle = useTitle((state) => state.setTitle);
  const supportService = useMemo(() => new SupportService(), []);

  const { data: supportsPage, isLoading: loading } = useSupportsQuery({
    page,
    pageSize,
    query: debouncedSearch,
  });
  const toggleStatusMutation = useToggleSupportStatusMutation();
  const deleteSupportMutation = useDeleteSupportMutation();

  const paginatedSupports = useMemo(
    () => supportsPage?.items ?? [],
    [supportsPage?.items],
  );
  const totalPages = supportsPage?.totalPages ?? 0;

  const openUpsertSupportModal = useCallback(
    async (support?: Support, skipPushParam = false): Promise<void> => {
      if (isModalOpenRef.current) return;
      isModalOpenRef.current = true;

      if (support && !skipPushParam) {
        handledDeepLinkRef.current = support.id;
        const params = new URLSearchParams(searchParams.toString());
        params.set("support", support.id);
        router.push(`?${params.toString()}`);
      }

      try {
        await openModal(UpsertSupport, {
          support,
        });
      } finally {
        isModalOpenRef.current = false;
      }

      const newParams = new URLSearchParams(searchParams.toString());
      newParams.delete("support");
      router.push(`?${newParams.toString()}`);
    },
    [openModal, router, searchParams],
  );

  const openChangePasswordModal = async (support: Support) => {
    await openModal<ChangePasswordProps, boolean>(ChangePassword, {
      userId: support.id,
      type: "support",
      name: support.name,
    });
  };

  useEffect(() => {
    setTitle(t("support_list"));
  }, [setTitle, t]);

  useEffect(() => {
    const supportId = searchParams.get("support");
    if (!supportId) {
      if (!isModalOpenRef.current) handledDeepLinkRef.current = null;
      return;
    }

    if (handledDeepLinkRef.current === supportId) return;

    const target = paginatedSupports.find((s) => s.id === supportId);
    if (target) {
      handledDeepLinkRef.current = supportId;
      void openUpsertSupportModal(target, true);
      return;
    }

    if (loading) return;

    handledDeepLinkRef.current = supportId;
    let cancelled = false;
    void supportService
      .getSupportById(supportId)
      .then((fetched) => {
        if (!cancelled && fetched) {
          void openUpsertSupportModal(fetched, true);
        }
      })
      .catch(() => {
        handledDeepLinkRef.current = null;
      });

    return () => {
      cancelled = true;
    };
  }, [
    loading,
    openUpsertSupportModal,
    paginatedSupports,
    searchParams,
    supportService,
  ]);

  const toggleSupportStatus = async (support: Support) => {
    const nextActive = !support.active;

    try {
      await toggleStatusMutation.mutateAsync(support.id);
      toast.success(
        t(`successfully_${nextActive ? "activated" : "deactivated"}`),
      );
    } catch (error) {
      console.error(error);
      toast.error(t(`could_not_${support.active ? "deactivate" : "activate"}`));
    }
  };

  const deleteSupport = async (supportId: string) => {
    try {
      const response = await Swal.fire({
        theme: "auto",
        icon: "warning",
        showCancelButton: true,
        cancelButtonColor: "#d33",
        text: sharedT("you_wont_be"),
        confirmButtonColor: "#3085d6",
        title: sharedT("are_you_sure"),
        cancelButtonText: sharedT("cancel"),
        confirmButtonText: sharedT("confirm"),
      });

      if (!response?.isConfirmed) return;

      await deleteSupportMutation.mutateAsync(supportId);
      toast.success(t("support_deleted"));

      if (paginatedSupports.length === 1 && page > 1) setPage(page - 1);
    } catch (error) {
      console.error(error);
      toast.error(t("could_not_delete"));
    }
  };

  const supportStatus = (isActive: boolean) => {
    return isActive ? "active" : "inactive";
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden gap-6 pb-6">
      <div className="shrink-0 max-h-fit grid sm:flex justify-between items-center flex-wrap gap-4">
        <p className="text-lg font-medium">{t("manage_supports")}</p>

        <div className="flex flex-1 justify-end items-center gap-4">
          <InputGroup className="md:min-w-44 max-w-fit">
            <InputGroupInput
              placeholder={t("search")}
              dataSlot="list-supports-search"
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />

            <InputGroupAddon>
              <Search />
            </InputGroupAddon>
          </InputGroup>

          <button
            data-slot="create-support"
            onClick={() => openUpsertSupportModal()}
            className="min-w-24 bg-linear-to-br! from-primary to-(--info) text-xs! sm:text-sm! text-white h-9 px-3 rounded transition-all place-content-center hover:brightness-75"
          >
            {t("create_support")}
          </button>
        </div>
      </div>

      <>
        <div className="min-h-0 flex-1 overflow-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{sharedT("name")}</TableHead>
                <TableHead>{t("email")}</TableHead>

                <TableHead className="text-center">
                  {sharedT("created_at")}
                </TableHead>

                <TableHead className="text-center">
                  {sharedT("status")}
                </TableHead>

                <TableHead className="text-center">
                  {sharedT("actions")}
                </TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={5}>
                    <div className="flex justify-center">
                      <Spinner />
                    </div>
                  </TableCell>
                </TableRow>
              ) : !paginatedSupports.length ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center">
                    {t("supports_not_found")}
                  </TableCell>
                </TableRow>
              ) : (
                paginatedSupports.map((support) => (
                  <TableRow
                    id={support.id}
                    key={support.id}
                    data-slot="support-row"
                  >
                    <TableCell>{support.name}</TableCell>
                    <TableCell>{support.email}</TableCell>

                    <TableCell className="text-center">
                      {format.dateTime(new Date(support.createdAt), {
                        dateStyle: "short",
                        timeStyle: "short",
                      })}
                    </TableCell>

                    <TableCell className="text-center">
                      <Badge
                        variant={support.active ? "success" : "danger"}
                        data-slot={`${supportStatus(support.active)}-support-status`}
                      >
                        {sharedT(supportStatus(support.active))}
                      </Badge>
                    </TableCell>

                    <TableCell>
                      <div className="flex justify-center items-center gap-2">
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              size="icon-sm"
                              variant="outline"
                              data-slot={`change-support-password-${support.id}`}
                              onClick={() => openChangePasswordModal(support)}
                            >
                              <KeyRound />
                            </Button>
                          </TooltipTrigger>

                          <TooltipContent>
                            <p>{t("change_password")}</p>
                          </TooltipContent>
                        </Tooltip>

                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              size="icon-sm"
                              variant="outline"
                              onClick={() => toggleSupportStatus(support)}
                              data-slot={`toggle-support-status-${support.id}`}
                            >
                              {support.active ? <Lock /> : <Unlock />}
                            </Button>
                          </TooltipTrigger>

                          <TooltipContent>
                            <p>
                              {sharedT(
                                support.active ? "deactivate" : "activate",
                              )}
                            </p>
                          </TooltipContent>
                        </Tooltip>

                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              size="icon-sm"
                              variant="outline"
                              data-slot={`edit-support-${support.id}`}
                              onClick={() => openUpsertSupportModal(support)}
                            >
                              <Pencil />
                            </Button>
                          </TooltipTrigger>

                          <TooltipContent>
                            <p>{sharedT("edit")}</p>
                          </TooltipContent>
                        </Tooltip>

                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              color="error"
                              size="icon-sm"
                              variant="destructive"
                              onClick={() => deleteSupport(support.id)}
                              data-slot={`delete-support-${support.id}`}
                            >
                              <Trash />
                            </Button>
                          </TooltipTrigger>

                          <TooltipContent>
                            <p>{sharedT("delete")}</p>
                          </TooltipContent>
                        </Tooltip>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {totalPages > 0 ? (
          <div className="shrink-0">
            <PaginationControls
              page={page}
              onPageChange={setPage}
              totalPages={totalPages}
            />
          </div>
        ) : null}
      </>
    </div>
  );
}
