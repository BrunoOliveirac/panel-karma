import { UserTypeEnum } from "@/lib/enums/user-type.enum";
import { apiMock } from "@/lib/mocks/api.mock";
import { ProfileService } from "./profile.service";

jest.mock("@/lib/client/axios", () => ({
  api: require("@/lib/mocks/api.mock").apiMock,
}));

describe("ProfileService", () => {
  const service = new ProfileService();
  const user = {
    id: "01",
    name: "Test User",
    email: "user@email.com",
    type: UserTypeEnum.USER,
  };

  it("loads the current profile", async () => {
    apiMock.get.mockResolvedValue({ data: user });
    await expect(service.getProfile()).resolves.toEqual(user);
    expect(apiMock.get).toHaveBeenCalledWith("/profile");
  });

  it("updates the profile through the BFF /api/profile route", async () => {
    apiMock.put.mockResolvedValue({ data: user });

    await expect(
      service.updateProfile({
        name: "Test User",
        email: "new@email.com",
        password: "Password1!",
      }),
    ).resolves.toEqual(user);

    expect(apiMock.put).toHaveBeenCalledWith(
      "/profile",
      {
        name: "Test User",
        email: "new@email.com",
        password: "Password1!",
      },
      { baseURL: "/api" },
    );
  });
});
