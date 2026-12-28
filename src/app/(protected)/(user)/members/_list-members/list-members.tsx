"use client";

import ExportMenu from "@/components/global/export-menu/export-menu";
import PaginationControls from "@/components/global/pagination-controls/pagination-controls";
import UserAvatar from "@/components/global/user-avatar/user-avatar";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { Member } from "@/lib/models/member";
import { useModal } from "@/lib/providers/modal-provider";
import {
  useMembersQuery,
  useUnlinkMemberMutation,
} from "@/lib/queries/members.queries";
import { useTitle } from "@/lib/store/use-title-store";
import { FolderOpenDot, Link2Off, MessageCircle, Search } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import Swal from "sweetalert2";
import { useDebouncedCallback } from "use-debounce";
import CreateMember from "../_create-member/create-member";
import ManagementProjects from "../_management-projects/management-projects";

export default function ListMembers() {
  const router = useRouter();
  const format = useFormatter();
  const { openModal } = useModal();
  const searchParams = useSearchParams();
  const t = useTranslations("list_members");
  const sharedT = useTranslations("shared");
  const query = searchParams.get("query") ?? "";
  const [isPending, startTransition] = useTransition();
  const [searchInput, setSearchInput] = useState(query);
  const [syncedQuery, setSyncedQuery] = useState(query);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());

  if (query !== syncedQuery) {
    setSyncedQuery(query);
    setSearchInput(query);
    setSelectedIds(new Set());
  }

  const setTitle = useTitle((state) => state.setTitle);

  /**
   * Get the current page from the search params
   * @returns The current page
   */
  const currentPage = useMemo(() => {
    const pageParam = Number(searchParams.get("page") ?? "0");
    return Number.isNaN(pageParam) || pageParam < 1 ? 1 : pageParam;
  }, [searchParams]);

  const { data, isLoading, isFetching } = useMembersQuery(query, currentPage);
  const unlinkMemberMutation = useUnlinkMemberMutation();

  const pageMembers = useMemo(() => data?.items ?? [], [data?.items]);
  const totalPages = data?.totalPages ?? 0;
  const showSpinner = isPending || isLoading;

  const selectedMemberIds = useMemo(() => [...selectedIds], [selectedIds]);

  const pageSelection = useMemo(() => {
    let selectedCount = 0;

    for (const member of pageMembers) {
      if (selectedIds.has(member.id)) selectedCount += 1;
    }

    return {
      allPageSelected:
        pageMembers.length > 0 && selectedCount === pageMembers.length,
      somePageSelected: selectedCount > 0 && selectedCount < pageMembers.length,
    };
  }, [pageMembers, selectedIds]);

  useEffect(() => setTitle(t("member_list")), [setTitle, t]);

  /**
   * Open the create member modal.
   */
  const openCreateMemberModal = useCallback(async (): Promise<void> => {
    await openModal(CreateMember, {});
  }, [openModal]);

  /**
   * Open the modal to manage the projects assigned to a member.
   * @param member The member whose projects will be managed.
   */
  const openManageProjectsModal = useCallback(
    async (member: Member): Promise<boolean> =>
      openModal(ManagementProjects, { member }),
    [openModal],
  );

  /**
   * Update search and pagination query params in the URL.
   * @param filterPaginationParams The page and/or query to apply.
   */
  const updateUrl = (filterPaginationParams: {
    page?: number;
    query?: string;
  }) => {
    const params = new URLSearchParams(searchParams.toString());

    if (filterPaginationParams.query !== undefined) {
      if (!filterPaginationParams.query) params.delete("query");
      else params.set("query", filterPaginationParams.query);

      params.set("page", "1");
    }

    if (filterPaginationParams.page !== undefined) {
      params.set("page", filterPaginationParams.page.toString());
    }

    startTransition(() => router.push(`/members?${params.toString()}`));
  };

  /**
   * Debounce the update of the search input.
   */
  const debouncedUpdateSearch = useDebouncedCallback((value: string) => {
    updateUrl({ query: value });
  }, 300);

  /**
   * Select or clear every member on the current page.
   * @param checked Whether the page should be selected.
   */
  const togglePage = (checked: boolean) => {
    setSelectedIds((current) => {
      const next = new Set(current);

      for (const member of pageMembers) {
        if (checked) next.add(member.id);
        else next.delete(member.id);
      }

      return next;
    });
  };

  /**
   * Select or clear a single member.
   * @param memberId The member id.
   * @param checked Whether the member should be selected.
   */
  const toggleRow = (memberId: string, checked: boolean) => {
    setSelectedIds((current) => {
      const next = new Set(current);

      if (checked) next.add(memberId);
      else next.delete(memberId);

      return next;
    });
  };

  /**
   * Ask for confirmation and unlink a member from the current user.
   * @param memberId The ID of the member to unlink.
   */
  const unlinkMember = async (memberId: string) => {
    try {
      const response = await Swal.fire({
        theme: "auto",
        icon: "warning",
        showCancelButton: true,
        cancelButtonColor: "#d33",
        text: t("unlink_warning"),
        confirmButtonColor: "#3085d6",
        title: sharedT("are_you_sure"),
        cancelButtonText: sharedT("cancel"),
        confirmButtonText: sharedT("confirm"),
      });

      if (!response?.isConfirmed) return;

      await unlinkMemberMutation.mutateAsync(memberId);
      toast.success(t("member_unlinked"));

      setSelectedIds((current) => {
        if (!current.has(memberId)) return current;

        const next = new Set(current);
        next.delete(memberId);
        return next;
      });
    } catch (error) {
      console.error(error);
      toast.error(t("could_not_unlink"));
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden gap-6 pb-6">
      <div className="shrink-0 max-h-fit grid sm:flex justify-between items-center flex-wrap gap-4">
        <p className="text-lg font-medium">{t("manage_members")}</p>

        <div className="flex flex-1 justify-end items-center gap-4">
          <InputGroup className="md:min-w-44 max-w-fit">
            <InputGroupInput
              value={searchInput}
              placeholder={t("search")}
              dataSlot="list-members-search"
              onChange={(e) => {
                setSearchInput(e.target.value);
                debouncedUpdateSearch(e.target.value);
              }}
            />

            <InputGroupAddon>
              <Search />
            </InputGroupAddon>
          </InputGroup>

          <div className="flex items-center gap-4">
            <ExportMenu
              type="members"
              selectedIds={selectedMemberIds}
              paginatedData={pageMembers}
            />

            <button
              data-slot="create-member"
              onClick={() => openCreateMemberModal()}
              className="min-w-24 bg-linear-to-br! from-primary to-(--info) text-xs! sm:text-sm! text-white h-9 px-3 rounded transition-all place-content-center hover:brightness-75"
            >
              {t("create_member")}
            </button>
          </div>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">
                <div className="flex justify-center">
                  <Checkbox
                    aria-label={sharedT("select_page")}
                    data-slot="select-page"
                    disabled={!pageMembers.length || showSpinner || isFetching}
                    checked={
                      pageSelection.somePageSelected
                        ? "indeterminate"
                        : pageSelection.allPageSelected
                    }
                    onCheckedChange={(checked) => togglePage(checked === true)}
                  />
                </div>
              </TableHead>

              <TableHead>{sharedT("name")}</TableHead>
              <TableHead>{t("email")}</TableHead>

              <TableHead className="text-center">
                {sharedT("created_at")}
              </TableHead>

              <TableHead className="text-center">
                {sharedT("actions")}
              </TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>
            {showSpinner ? (
              <TableRow>
                <TableCell colSpan={5}>
                  <div className="flex justify-center">
                    <Spinner />
                  </div>
                </TableCell>
              </TableRow>
            ) : !pageMembers.length ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center">
                  {t("members_not_found")}
                </TableCell>
              </TableRow>
            ) : (
              pageMembers.map((member) => (
                <TableRow id={member.id} key={member.id} data-slot="member-row">
                  <TableCell>
                    <div className="flex justify-center">
                      <Checkbox
                        checked={selectedIds.has(member.id)}
                        aria-label={sharedT("select_name", {
                          name: member.name,
                        })}
                        data-slot={`select-member-${member.id}`}
                        onCheckedChange={(checked) =>
                          toggleRow(member.id, checked === true)
                        }
                      />
                    </div>
                  </TableCell>

                  <TableCell>
                    <div className="flex items-center gap-3 min-w-0">
                      <UserAvatar
                        size={32}
                        name={member.name}
                        avatar={member.avatar}
                      />
                      <span className="truncate" data-slot="member-name">
                        {member.name}
                      </span>
                    </div>
                  </TableCell>

                  <TableCell>{member.email}</TableCell>

                  <TableCell className="text-center">
                    {format.dateTime(new Date(member.createdAt), {
                      dateStyle: "short",
                      timeStyle: "short",
                    })}
                  </TableCell>

                  <TableCell>
                    <div className="flex justify-center items-center gap-2">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            size="icon-sm"
                            variant="outline"
                            onClick={() =>
                              router.push(
                                `/chat?directUserId=${encodeURIComponent(member.id)}`,
                              )
                            }
                            data-slot={`chat-member-${member.id}`}
                          >
                            <MessageCircle />
                          </Button>
                        </TooltipTrigger>

                        <TooltipContent>
                          <p>{t("start_chat")}</p>
                        </TooltipContent>
                      </Tooltip>

                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            size="icon-sm"
                            variant="outline"
                            onClick={() => openManageProjectsModal(member)}
                            data-slot={`manage-projects-member-${member.id}`}
                          >
                            <FolderOpenDot />
                          </Button>
                        </TooltipTrigger>

                        <TooltipContent>
                          <p>{t("manage_projects")}</p>
                        </TooltipContent>
                      </Tooltip>

                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            color="error"
                            size="icon-sm"
                            variant="destructive"
                            onClick={() => unlinkMember(member.id)}
                            data-slot={`unlink-member-${member.id}`}
                          >
                            <Link2Off />
                          </Button>
                        </TooltipTrigger>

                        <TooltipContent>
                          <p>{t("unlink")}</p>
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

      {totalPages > 0 && (
        <div>
          <PaginationControls
            page={currentPage}
            totalPages={totalPages}
            onPageChange={(page) => updateUrl({ page })}
          />
        </div>
      )}
    </div>
  );
}
