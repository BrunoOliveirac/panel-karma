import { api } from "../client/axios";
import { Pagination } from "../interfaces/pagination";
import { Client } from "../models/client";

export interface ListClientsParams {
  page?: number;
  pageSize?: number;
  query?: string;
  favorite?: boolean;
}

interface UpsertClientParams {
  id?: string;
  name: string;
  email: string;
  phone: string;
  notes?: string;
  budget: number;
  sectorId?: string;
}

export class ClientService {
  /**
   * Get paginated clients for the authenticated user.
   * @param params Page, page size, search query, and optional favorite filter.
   * @returns A paginated list of clients.
   */
  public getAllClients = async (
    params: ListClientsParams = {},
  ): Promise<Pagination<Client>> => {
    const { page = 1, pageSize = 10, query = "", favorite } = params;
    const response = await api.get<Pagination<Client>>("/clients/list", {
      params: {
        page,
        pageSize,
        query: query.trim() || undefined,
        favorite: favorite !== undefined ? favorite : undefined,
      },
    });
    return response.data;
  };

  /**
   * Get every client for the authenticated user without pagination (dropdowns/exports).
   * @returns An array of clients.
   */
  public getAllClientsUnpaginated = async (): Promise<Client[]> => {
    const clients = (await api.get<Client[]>("/clients/list-all")).data;
    return clients;
  };

  /**
   * Get a single client by ID.
   * @param clientId Client ID.
   */
  public getClientById = async (clientId: string): Promise<Client> => {
    const response = await api.get<Client>(`/clients/${clientId}`);
    return response.data;
  };

  /**
   * Check if the email is already in use for the authenticated user.
   * @param email The email to check.
   * @returns True if the email is valid, false otherwise.
   */
  public checkEmail = async (email: string): Promise<boolean> => {
    const response = await api.post<boolean>("/clients/check-email", {
      email,
    });

    return response.data;
  };

  /**
   * Create or update a client.
   * @param client The client to create or update.
   * @returns The id of the created or updated client.
   */
  public upsertClient = async (client: UpsertClientParams): Promise<string> => {
    const response = await api.post<string>("/clients/upsert", client);
    return response.data;
  };

  /**
   * Toggle the favorite status of a client.
   * @param clientId Client ID to toggle the favorite status.
   * @param favorite The new favorite status.
   */
  public toggleFavorite = async (
    clientId: string,
    favorite: boolean,
  ): Promise<void> => {
    await api.patch(`/clients/favorite/${clientId}`, favorite);
  };

  /**
   * Delete a client.
   * @param clientId The ID of the client to delete.
   */
  public deleteClient = async (clientId: string): Promise<void> => {
    await api.delete(`/clients/delete/${clientId}`);
  };
}
