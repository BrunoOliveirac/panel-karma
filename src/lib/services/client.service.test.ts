import { apiMock } from "@/lib/mocks/api.mock";
import { ClientService } from "./client.service";

jest.mock("@/lib/client/axios", () => ({
  api: apiMock,
}));

describe("ClientService", () => {
  const service = new ClientService();

  it("lists clients for the logged user", async () => {
    const page = { items: [{ id: "01" }], totalPages: 1, total: 1 };
    apiMock.get.mockResolvedValue({ data: page });

    await expect(service.getAllClients()).resolves.toEqual(page);
    expect(apiMock.get).toHaveBeenCalledWith("/clients/list", {
      params: { page: 1, pageSize: 10, query: undefined, favorite: undefined },
    });
  });

  it("checks whether an email is available", async () => {
    apiMock.post.mockResolvedValue({ data: true });

    await expect(service.checkEmail("client@email.com")).resolves.toBe(true);
    expect(apiMock.post).toHaveBeenCalledWith("/clients/check-email", {
      email: "client@email.com",
    });
  });

  it("upserts a client", async () => {
    apiMock.post.mockResolvedValue({ data: "01" });

    const payload = {
      name: "Client",
      email: "client@email.com",
      phone: "12345678",
      budget: 100,
    };

    await expect(service.upsertClient(payload)).resolves.toBe("01");
    expect(apiMock.post).toHaveBeenCalledWith("/clients/upsert", payload);
  });

  it("toggles a client favorite", async () => {
    apiMock.patch.mockResolvedValue({});
    await service.toggleFavorite("01", true);
    expect(apiMock.patch).toHaveBeenCalledWith("/clients/favorite/01", true);
  });

  it("deletes a client", async () => {
    apiMock.delete.mockResolvedValue({});
    await service.deleteClient("01");
    expect(apiMock.delete).toHaveBeenCalledWith("/clients/delete/01");
  });
});
