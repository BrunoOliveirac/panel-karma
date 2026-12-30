import { api } from "@/lib/client/axios";
import { Sector } from "@/lib/models/sector";
import { exportToExcel } from "./base-xlsx.service";
import {
  ExportCurrentPageParams,
  ExportSelectedParams,
  IExportParams,
} from "@/lib/interfaces/xlsx";

export class SectorsXlsxService {
  /**
   * Export all sectors to an Excel file
   * @param exportParams - locale and translation function
   */
  public async exportAll({ locale, t }: IExportParams): Promise<void> {
    const sectors = (await api.get<Sector[]>("/sectors/list-all")).data;
    await this.export({ locale, t, data: sectors });
  }

  /**
   * Export the current page of sectors to an Excel file
   * @param exportParams - locale, translation function and sectors
   */
  public exportCurrentPage(exportParams: ExportCurrentPageParams<Sector>) {
    return this.export(exportParams);
  }

  /**
   * Export the selected sectors to an Excel file
   * @param exportParams - The parameters for the export
   */
  public async exportSelected({
    t,
    locale,
    dataIds,
  }: ExportSelectedParams): Promise<void> {
    const sectors = (
      await api.post<Sector[]>("/sectors/list-by-ids", { ids: dataIds })
    ).data;

    await this.export({ locale, t, data: sectors.sort((a, b) => a.name.localeCompare(b.name)) });
  }

  /**
   * Export the sectors to an Excel file
   * @param param.sectors - The sectors to export
   * @param param.locale - The locale to use for the date formatting
   * @param param.t - The translation function to use for the column names
   */
  private async export({
    t,
    locale,
    data: sectors,
  }: ExportCurrentPageParams<Sector>): Promise<void> {
    const data = sectors.map((sector) => ({
      [t("name")]: sector.name,
      [t("status")]: t(`${sector.active ? "active" : "inactive"}`),
      [t("created_at")]: Intl.DateTimeFormat(locale, {
        dateStyle: "short",
        timeStyle: "short",
      }).format(new Date(sector.createdAt)),
    }));

    await exportToExcel(data, "sectors");
  }
}
