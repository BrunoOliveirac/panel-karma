import { api } from "../client/axios";
import { Pagination } from "../interfaces/pagination";
import { Support } from "../models/support";

export interface ListSupportsParams {
  page?: number;
  pageSize?: number;
  query?: string;
}

export class SupportService {
  /**
   * Get paginated support users.
   * @param params Page, page size, and search query.
   * @returns A paginated list of supports.
   */
  public getAllSupports = async (
    params: ListSupportsParams = {},
  ): Promise<Pagination<Support>> => {
    const { page = 1, pageSize = 10, query = "" } = params;
    const response = await api.get<Pagination<Support>>("/supports/list", {
      params: {
        page,
        pageSize,
        query: query.trim() || undefined,
      },
    });
    return response.data;
  };

  /**
   * Get a single support user by ID.
   * @param supportId Support ID.
   */
  public getSupportById = async (supportId: string): Promise<Support> => {
    const response = await api.get<Support>(`/supports/${supportId}`);
    return response.data;
  };

  /**
   * Create or update a support user.
   * @param support The support to create or update.
   * @returns The id of the created or updated support.
   */
  public upsertSupport = async (
    support: Partial<Support> & { password?: string },
  ): Promise<string> => {
    const response = await api.post<string>("/supports/upsert", support);
    return response.data;
  };

  /**
   * Check if an e-mail is available.
   * @param email The e-mail to check.
   * @param supportId Optional support ID to exclude when editing.
   * @returns True if the e-mail is available.
   */
  public checkEmail = async (
    email: string,
    supportId?: string,
  ): Promise<boolean> => {
    const response = await api.post<boolean>("/supports/check-email", {
      email,
      supportId,
    });

    return response.data;
  };

  /**
   * Toggle the active status of a support user.
   * @param supportId The ID of the support user.
   */
  public toggleStatus = async (supportId: string): Promise<void> => {
    await api.patch(`/supports/toggle-status/${supportId}`);
  };

  /**
   * Update a support user's password.
   * @param supportId The ID of the support user.
   * @param password The new password.
   */
  public updatePassword = async (
    supportId: string,
    password: string,
  ): Promise<void> => {
    await api.patch(`/supports/update-password/${supportId}`, { password });
  };

  /**
   * Soft delete a support user.
   * @param supportId The ID of the support user to delete.
   */
  public deleteSupport = async (supportId: string): Promise<void> => {
    await api.delete(`/supports/delete/${supportId}`);
  };
}
