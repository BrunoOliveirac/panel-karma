import { api } from "@/lib/client/axios";
import {
  ExportCurrentPageParams,
  ExportSelectedParams,
  IExportParams,
} from "@/lib/interfaces/xlsx";
import { Member } from "@/lib/models/member";
import { exportToExcel } from "./base-xlsx.service";

export class MembersXlsxService {
  /**
   * Export every member linked to the logged user.
   * @param exportParams - locale and translation function
   */
  public async exportAll({ locale, t }: IExportParams): Promise<void> {
    const members = (await api.get<Member[]>("/members/list-all")).data;
    await this.export({ locale, t, data: members });
  }

  /**
   * Export the members already loaded on the current page.
   * @param exportParams - locale, translation function and members
   */
  public exportCurrentPage(exportParams: ExportCurrentPageParams<Member>) {
    return this.export(exportParams);
  }

  /**
   * Export the members selected by id.
   * @param exportParams - locale, translation function and member ids
   */
  public async exportSelected({
    t,
    locale,
    dataIds,
  }: ExportSelectedParams): Promise<void> {
    const members = (
      await api.post<Member[]>("/members/list-by-ids", {
        ids: dataIds,
      })
    ).data;

    await this.export({
      locale,
      t,
      data: members.sort((a, b) => a.name.localeCompare(b.name)),
    });
  }

  /**
   * Build the spreadsheet rows and download the file.
   * @param param.data - Members to export
   * @param param.locale - Locale used to format dates
   * @param param.t - Translation function used for the column names
   */
  private async export({
    t,
    locale,
    data: members,
  }: ExportCurrentPageParams<Member>): Promise<void> {
    const data = members.map((member) => ({
      [t("name")]: member.name,
      [t("email")]: member.email,
      [t("created_at")]: Intl.DateTimeFormat(locale, {
        dateStyle: "short",
        timeStyle: "short",
      }).format(new Date(member.createdAt)),
    }));

    await exportToExcel(data, "members");
  }
}
