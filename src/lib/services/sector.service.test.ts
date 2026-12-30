import { apiMock } from "@/lib/mocks/api.mock";
import { Sector } from "@/lib/models/sector";
import { SectorService } from "./sector.service";

jest.mock("@/lib/client/axios", () => ({
  api: require("@/lib/mocks/api.mock").apiMock,
}));

describe("SectorService", () => {
  const service = new SectorService();

  it("lists sectors for the logged user", async () => {
    const page = { items: [{ id: "s1" }], totalPages: 1, total: 1 };
    apiMock.get.mockResolvedValue({ data: page });
    await expect(service.getAllSectors()).resolves.toEqual(page);
    expect(apiMock.get).toHaveBeenCalledWith("/sectors/list", {
      params: { page: 1, pageSize: 10, query: undefined },
    });
  });

  it("lists active sectors for the logged user", async () => {
    apiMock.get.mockResolvedValue({ data: [{ id: "s1" }] });
    await expect(service.getAllActiveSectors()).resolves.toEqual([{ id: "s1" }]);
    expect(apiMock.get).toHaveBeenCalledWith("/sectors/list-actives");
  });

  it("upserts a sector", async () => {
    apiMock.post.mockResolvedValue({ data: "s1" });
    const sector = { id: "s1", name: "Finance" } as Sector;

    await expect(service.upsertSector(sector)).resolves.toBe("s1");
    expect(apiMock.post).toHaveBeenCalledWith("/sectors/upsert", sector);
  });

  it("deletes a sector", async () => {
    apiMock.delete.mockResolvedValue({});
    await service.deleteSector("s1");
    expect(apiMock.delete).toHaveBeenCalledWith("/sectors/delete/s1");
  });
});
