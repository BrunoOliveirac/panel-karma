import { api } from "../client/axios";
import { Pagination } from "../interfaces/pagination";
import { Sector } from "../models/sector";

export interface ListSectorsParams {
  page?: number;
  pageSize?: number;
  query?: string;
}

export class SectorService {
  /**
   * Get paginated sectors for the authenticated user.
   * @param params Page, page size, and search query.
   * @returns A paginated list of sectors.
   */
  public getAllSectors = async (
    params: ListSectorsParams = {},
  ): Promise<Pagination<Sector>> => {
    const { page = 1, pageSize = 10, query = "" } = params;
    const response = await api.get<Pagination<Sector>>("/sectors/list", {
      params: {
        page,
        pageSize,
        query: query.trim() || undefined,
      },
    });
    return response.data;
  };

  /**
   * Get a single sector by ID.
   * @param sectorId Sector ID.
   */
  public getSectorById = async (sectorId: string): Promise<Sector> => {
    const response = await api.get<Sector>(`/sectors/${sectorId}`);
    return response.data;
  };

  /**
   * Get all active sectors for the authenticated user.
   * @returns An array of active sectors.
   */
  public getAllActiveSectors = async (): Promise<Sector[]> => {
    const sectors = (await api.get<Sector[]>("/sectors/list-actives")).data;
    return sectors;
  };

  /**
   * Create or update a sector.
   * @param sector The sector to create or update.
   * @returns The id of the created or updated sector.
   */
  public upsertSector = async (sector: Sector): Promise<string> => {
    const response = await api.post<string>("/sectors/upsert", sector);
    return response.data;
  };

  /**
   * Delete a sector.
   * @param sectorId The ID of the sector to delete.
   */
  public deleteSector = async (sectorId: string): Promise<void> => {
    await api.delete(`/sectors/delete/${sectorId}`);
  };
}
