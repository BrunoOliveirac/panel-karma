import { apiMock } from "@/lib/mocks/api.mock";
import { TicketStatusEnum } from "../enums/ticket-status.enum";
import { TicketService } from "./ticket.service";

jest.mock("@/lib/client/axios", () => ({
  api: apiMock,
}));

describe("TicketService", () => {
  const service = new TicketService();

  it("counts tickets for the authenticated user", async () => {
    const counts = {
      open: 1,
      inProgress: 0,
      resolved: 0,
      cancelled: 0,
      all: 1,
    };

    apiMock.get.mockResolvedValue({ data: counts });

    await expect(service.countTickets()).resolves.toEqual(counts);
    expect(apiMock.get).toHaveBeenCalledWith("/tickets/counts");
  });

  it("creates a ticket for the authenticated user", async () => {
    apiMock.post.mockResolvedValue({ data: "t1" });

    await expect(
      service.createTicket({ title: "Printer", description: "Paper jam" }),
    ).resolves.toBe("t1");

    expect(apiMock.post).toHaveBeenCalledWith("/tickets/create", {
      title: "Printer",
      description: "Paper jam",
    });
  });

  it("accepts a ticket as the authenticated support", async () => {
    apiMock.post.mockResolvedValue({ data: "ok" });

    await expect(service.acceptTicket("t1")).resolves.toBe("ok");
    expect(apiMock.post).toHaveBeenCalledWith("/tickets/accept", {
      ticketId: "t1",
    });
  });

  it("resolves and cancels a ticket by id", async () => {
    apiMock.post.mockResolvedValue({ data: "ok" });

    await expect(service.resolveTicket("t1")).resolves.toBe("ok");
    await expect(service.cancelTicket("t9")).resolves.toBe("ok");

    expect(apiMock.post).toHaveBeenCalledWith("/tickets/resolve/t1");
    expect(apiMock.post).toHaveBeenCalledWith("/tickets/cancel/t9");
  });

  it("lists a page with only the filters that were set", async () => {
    apiMock.get.mockResolvedValue({
      data: { items: [], totalPages: 0, total: 0 },
    });

    await service.listTickets({
      page: 2,
      pageSize: 5,
      query: " printer ",
      status: TicketStatusEnum.IN_PROGRESS,
      startDate: "2026-09-01",
      timeZone: "America/Sao_Paulo",
    });

    expect(apiMock.get).toHaveBeenCalledWith("/tickets/list", {
      params: {
        page: 2,
        pageSize: 5,
        query: "printer",
        status: TicketStatusEnum.IN_PROGRESS,
        startDate: "2026-09-01",
        timeZone: "America/Sao_Paulo",
      },
    });

    await service.listTickets({
      page: 1,
      pageSize: 5,
      query: "   ",
      status: null,
    });

    expect(apiMock.get).toHaveBeenCalledWith("/tickets/list", {
      params: { page: 1, pageSize: 5 },
    });
  });
});
