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
import { Sector } from "@/lib/models/sector";
import { useModal } from "@/lib/providers/modal-provider";
import {
  useDeleteSectorMutation,
  useSectorsQuery,
  useToggleSectorStatusMutation,
} from "@/lib/queries/sectors.queries";
import { SectorService } from "@/lib/services/sector.service";
import { useTitle } from "@/lib/store/use-title-store";
import { Lock, Pencil, Search, Trash, Unlock } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import Swal from "sweetalert2";
import { useDebounce } from "use-debounce";
import UpsertSector from "../_upsert-sector/upsert-sector";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import ExportMenu from "@/components/global/export-menu/export-menu";
import { Checkbox } from "@/components/ui/checkbox";

export default function ListSectors() {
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
  const t = useTranslations("list_sectors");
  const sharedT = useTranslations("shared");
  const setTitle = useTitle((state) => state.setTitle);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const sectorService = useMemo(() => new SectorService(), []);

  const { data: sectorsPage, isLoading: loading } = useSectorsQuery({
    page,
    pageSize,
    query: debouncedSearch,
  });
  const toggleStatusMutation = useToggleSectorStatusMutation();
  const deleteSectorMutation = useDeleteSectorMutation();

  const paginatedSectors = useMemo(
    () => sectorsPage?.items ?? [],
    [sectorsPage?.items],
  );
  const totalPages = sectorsPage?.totalPages ?? 0;

  const selectedSectorIds = useMemo(() => [...selectedIds], [selectedIds]);

  const pageSelection = useMemo(() => {
    let selectedCount = 0;

    for (const sector of paginatedSectors) {
      if (selectedIds.has(sector.id)) selectedCount += 1;
    }

    return {
      allPageSelected:
        paginatedSectors.length > 0 &&
        selectedCount === paginatedSectors.length,
      somePageSelected:
        selectedCount > 0 && selectedCount < paginatedSectors.length,
    };
  }, [paginatedSectors, selectedIds]);

  /**
   * Open the upsert sector modal.
   * @param sector The sector to edit.
   */
  const openUpsertSectorModal = useCallback(
    async (sector?: Sector, skipPushParam = false): Promise<void> => {
      if (isModalOpenRef.current) return;
      isModalOpenRef.current = true;

      if (sector && !skipPushParam) {
        handledDeepLinkRef.current = sector.id;
        const params = new URLSearchParams(searchParams.toString());
        params.set("sector", sector.id);
        router.push(`?${params.toString()}`);
      }

      try {
        await openModal(UpsertSector, {
          sector,
        });
      } finally {
        isModalOpenRef.current = false;
      }

      const newParams = new URLSearchParams(searchParams.toString());
      newParams.delete("sector");
      router.push(`?${newParams.toString()}`);
    },
    [openModal, router, searchParams],
  );

  useEffect(() => {
    setTitle(t("sector_list"));
  }, [setTitle, t]);

  useEffect(() => {
    const sectorId = searchParams.get("sector");
    if (!sectorId) {
      if (!isModalOpenRef.current) handledDeepLinkRef.current = null;
      return;
    }

    if (handledDeepLinkRef.current === sectorId) return;

    const target = paginatedSectors.find((c) => c.id === sectorId);
    if (target) {
      handledDeepLinkRef.current = sectorId;
      void openUpsertSectorModal(target, true);
      return;
    }

    if (loading) return;

    handledDeepLinkRef.current = sectorId;
    let cancelled = false;
    void sectorService
      .getSectorById(sectorId)
      .then((fetched) => {
        if (!cancelled && fetched) {
          void openUpsertSectorModal(fetched, true);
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
    openUpsertSectorModal,
    paginatedSectors,
    searchParams,
    sectorService,
  ]);

  /**
   * Toggle the status of a sector.
   * @param sector The sector to toggle.
   */
  const toogleSectorStatus = async (sector: Sector) => {
    const nextActive = !sector.active;

    try {
      await toggleStatusMutation.mutateAsync(sector);
      toast.success(
        t(`successfully_${nextActive ? "activated" : "deactivated"}`),
      );
    } catch (error) {
      console.error(error);
      toast.error(t(`could_not_${nextActive ? "activate" : "deactivate"}`));
    }
  };

  /**
   * Delete a sector.
   * @param sectorId The ID of the sector to delete.
   */
  const deleteSector = async (sectorId: string) => {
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

      await deleteSectorMutation.mutateAsync(sectorId);
      toast.success(t("sector_deleted"));

      if (paginatedSectors.length === 1 && page > 1) setPage(page - 1);
    } catch (error) {
      console.error(error);
      toast.error(t("could_not_delete"));
    }
  };

  const sectorStatus = (isActive: boolean) => {
    return isActive ? "active" : "inactive";
  };

  /**
   * Select or clear every sector on the current page.
   * @param checked Whether the page should be selected.
   */
  const togglePage = (checked: boolean) => {
    setSelectedIds((current) => {
      const next = new Set(current);

      for (const sector of paginatedSectors) {
        if (checked) next.add(sector.id);
        else next.delete(sector.id);
      }

      return next;
    });
  };

  /**
   * Select or clear a single sector.
   * @param sectorId 
   * @param checked Whether the sector should be selected.
   */
  const toggleRow = (sectorId: string, checked: boolean) => {
    setSelectedIds((current) => {
      const next = new Set(current);

      if (checked) next.add(sectorId);
      else next.delete(sectorId);

      return next;
    });
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden gap-6 pb-6">
      <div className="shrink-0 max-h-fit grid sm:flex justify-between items-center flex-wrap gap-4">
        <p className="text-lg font-medium">{t("manage_sectors")}</p>
        <div className="flex flex-1 justify-end items-center gap-4">
          <InputGroup className="md:min-w-44 max-w-fit">
            <InputGroupInput
              placeholder={t("search")}
              dataSlot="list-sectors-search"
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />

            <InputGroupAddon>
              <Search />
            </InputGroupAddon>
          </InputGroup>

          <div className="flex items-center gap-4">
            <ExportMenu
              type="sectors"
              selectedIds={selectedSectorIds}
              paginatedData={paginatedSectors}
            />
            <button
              data-slot="create-sector"
              onClick={() => openUpsertSectorModal()}
              className="min-w-24 bg-linear-to-br! from-primary to-(--info) text-xs! sm:text-sm! text-white h-9 px-3 rounded transition-all place-content-center hover:brightness-75"
            >
              {t("create_sector")}
            </button>
          </div>
        </div>
      </div>

      <>
        <div className="min-h-0 flex-1 overflow-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">
                  <div className="flex justify-center">
                    <Checkbox
                      aria-label={sharedT("select_page")}
                      data-slot="select-page"
                      disabled={!paginatedSectors.length}
                      checked={
                        pageSelection.somePageSelected
                          ? "indeterminate"
                          : pageSelection.allPageSelected
                      }
                      onCheckedChange={(checked) =>
                        togglePage(checked === true)
                      }
                    />
                  </div>
                </TableHead>

                <TableHead>{sharedT("name")}</TableHead>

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
                  <TableCell colSpan={4}>
                    <div className="flex justify-center">
                      <Spinner />
                    </div>
                  </TableCell>
                </TableRow>
              ) : !paginatedSectors.length ? (
                <TableRow>
                  <TableCell colSpan={4} className="text-center">
                    {t("sectors_not_found")}
                  </TableCell>
                </TableRow>
              ) : (
                paginatedSectors.map((sector) => (
                  <TableRow
                    id={sector.id}
                    key={sector.id}
                    data-slot="sector-row"
                  >
                    <TableCell>
                      <div className="flex justify-center">
                        <Checkbox
                          checked={selectedIds.has(sector.id)}
                          aria-label={sharedT("select_name", {
                            name: sector.name,
                          })}
                          data-slot={`select-sector-${sector.id}`}
                          onCheckedChange={(checked) =>
                            toggleRow(sector.id, checked === true)
                          }
                        />
                      </div>
                    </TableCell>

                    <TableCell>{sector.name}</TableCell>

                    <TableCell className="text-center">
                      {format.dateTime(new Date(sector.createdAt), {
                        dateStyle: "short",
                        timeStyle: "short",
                      })}
                    </TableCell>

                    <TableCell className="text-center">
                      <Badge
                        variant={sector.active ? "success" : "danger"}
                        data-slot={`${sectorStatus(sector.active)}-sector-status`}
                      >
                        {sharedT(sectorStatus(sector.active))}
                      </Badge>
                    </TableCell>

                    <TableCell>
                      <div className="flex justify-center items-center gap-2">
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              size="icon-sm"
                              variant="outline"
                              onClick={() => toogleSectorStatus(sector)}
                              data-slot={`toggle-sector-status-${sector.id}`}
                            >
                              {sector.active ? <Lock /> : <Unlock />}
                            </Button>
                          </TooltipTrigger>

                          <TooltipContent>
                            <p>
                              {sharedT(
                                sector.active ? "deactivate" : "activate",
                              )}
                            </p>
                          </TooltipContent>
                        </Tooltip>

                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              size="icon-sm"
                              variant="outline"
                              data-slot={`edit-sector-${sector.id}`}
                              onClick={() => openUpsertSectorModal(sector)}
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
                              onClick={() => deleteSector(sector.id)}
                              data-slot={`delete-sector-${sector.id}`}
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
