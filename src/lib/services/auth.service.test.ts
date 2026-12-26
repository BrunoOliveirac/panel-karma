import axios from "axios";
import { AuthService } from "./auth.service";

jest.mock("axios", () => ({
  post: jest.fn(),
}));

const axiosPostMock = axios.post as jest.Mock;

describe("AuthService", () => {
  const service = new AuthService();

  beforeEach(() => {
    axiosPostMock.mockReset();
    axiosPostMock.mockResolvedValue({ data: { ok: true } });
  });

  it("logs in directly through the BFF /api/login endpoint", async () => {
    await service.login({ email: "user@email.com", password: "password1" });

    expect(axiosPostMock).toHaveBeenCalledWith(
      "/api/login",
      {
        email: "user@email.com",
        password: "password1",
      },
      { withCredentials: true },
    );
  });

  it("registers directly through the BFF /api/register endpoint", async () => {
    await service.register({
      name: "Jane",
      email: "jane@email.com",
      password: "Password1!",
    });

    expect(axiosPostMock).toHaveBeenCalledWith(
      "/api/register",
      {
        name: "Jane",
        email: "jane@email.com",
        password: "Password1!",
      },
      { withCredentials: true },
    );
  });
});
