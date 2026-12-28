import { UserTypeEnum } from "../enums/user-type.enum";
import { LoggedUser } from "../types/logged-user";

/** Default logged user used by Jest instead of the old `user` cookie. */
export const mockLoggedUser: LoggedUser = {
  id: "01",
  name: "Test User",
  email: "user01@email.com",
  type: UserTypeEnum.USER,
};

let currentMockUser: LoggedUser | null = null;

export function getMockLoggedUser(): LoggedUser | null {
  return currentMockUser;
}

export function setMockLoggedUser(user: LoggedUser = mockLoggedUser) {
  currentMockUser = user;
}

export function clearMockLoggedUser() {
  currentMockUser = null;
}
