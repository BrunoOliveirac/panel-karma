import { api } from "../client/axios";
import { LoggedUser } from "../types/logged-user";

export interface UpdateProfileParams {
  name: string;
  email: string;
  password?: string;
  avatar?: string | null;
}

export class ProfileService {
  /**
   * Get the logged-in user details.
   * @returns The logged-in user.
   */
  public getProfile = async (): Promise<LoggedUser> => {
    return (await api.get<LoggedUser>("/profile")).data;
  };

  /**
   * Update the logged-in user's own profile (name, email, avatar, optional password)
   * through the BFF `/api/profile` route so rotated session cookies are updated
   * server-side without exposing tokens to browser JavaScript.
   *
   * @param params Profile fields to persist.
   * @returns The updated logged-in user.
   */
  public updateProfile = async (
    params: UpdateProfileParams,
  ): Promise<LoggedUser> => {
    return (
      await api.put<LoggedUser>("/profile", params, { baseURL: "/api" })
    ).data;
  };
}
