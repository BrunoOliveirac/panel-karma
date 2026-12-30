/* eslint-disable @typescript-eslint/no-explicit-any */
import { renderWithProviders } from "@/lib/mocks/render-with-providers.mock";
import { useFormatter } from "next-intl";
import ListSectors from "./list-sectors";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Swal from "sweetalert2";

const deleteSectorMock = jest.fn();
const upsertSectorMock = jest.fn();
const getAllSectorsMock = jest.fn();
const exportAllMock = jest.fn();
const exportCurrentPageMock = jest.fn();
const exportSelectedMock = jest.fn();

jest.mock("sweetalert2", () => ({
  __esModule: true,
  default: { fire: jest.fn() },
}));

jest.mock("use-intl", () => {
  const translate = (key: string) => key;
  return { useTranslations: () => translate };
});

jest.mock("next-intl", () => {
  const translate = (key: string) => key;
  return {
    useTranslations: () => translate,
    useFormatter: jest.fn(),
    useLocale: () => "en",
  };
});

jest.mock("@/components/ui/tooltip", () => ({
  TooltipProvider: ({ children }: { children: React.ReactNode }) => children,
  Tooltip: ({ children }: { children: React.ReactNode }) => children,
  TooltipTrigger: ({ children }: { children: React.ReactNode }) => children,
  TooltipContent: ({ children }: { children: React.ReactNode }) => children,
}));

jest.mock("sonner", () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn() }),
  useSearchParams: () => ({ get: jest.fn() }),
}));

jest.mock("@/lib/services/sector.service", () => {
  return {
    SectorService: jest.fn().mockImplementation(() => ({
      upsertSector: upsertSectorMock,
      getAllSectors: getAllSectorsMock,
      deleteSector: (...args: string[]) => deleteSectorMock(...args),
    })),
  };
});

jest.mock("@/lib/services/exports/sectors-xlsx.service", () => ({
  SectorsXlsxService: jest.fn().mockImplementation(() => ({
    exportAll: (...args: unknown[]) => exportAllMock(...args),
    exportCurrentPage: (...args: unknown[]) => exportCurrentPageMock(...args),
    exportSelected: (...args: unknown[]) => exportSelectedMock(...args),
  })),
}));

jest.mocked(useFormatter).mockReturnValue({
  dateTime: jest.fn().mockReturnValue("01/01/2024 10:30"),
} as any);

const mockSectors = (count = 15) => {
  return new Array(count).fill(null).map((_, i) => {
    const padNumber = (i + 1).toString().padStart(2, "0");

    return {
      id: padNumber,
      active: i % 2 === 0,
      userId: i.toString(),
      createdAt: new Date(),
      name: `Sector ${padNumber}`,
    };
  });
};

const mockSector = (active: boolean) => [
  {
    id: "01",
    active,
    userId: "0",
    createdAt: new Date(),
    name: "Sector 01",
  },
];

const paginateSectors = (
  all: ReturnType<typeof mockSectors>,
  params: { page?: number; pageSize?: number; query?: string } = {},
) => {
  const { page = 1, pageSize = 10, query = "" } = params;
  const term = query.trim().toLowerCase();
  const filtered = term
    ? all.filter((s) => s.name.toLowerCase().includes(term))
    : all;
  const start = (page - 1) * pageSize;
  return {
    items: filtered.slice(start, start + pageSize),
    totalPages: Math.ceil(filtered.length / pageSize),
    total: filtered.length,
  };
};

describe("ListSectors", () => {
  beforeEach(() => {
    getAllSectorsMock.mockReset();
    exportAllMock.mockClear();
    exportCurrentPageMock.mockClear();
    exportSelectedMock.mockClear();
  });

  it("Should show an empty list", async () => {
    getAllSectorsMock.mockResolvedValue(paginateSectors([]));
    renderWithProviders(<ListSectors />);
    expect(screen.getByTestId("spinner")).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText("sectors_not_found")).toBeInTheDocument();
    });
  });

  it("Should load the sectors", async () => {
    const all = mockSectors();
    getAllSectorsMock.mockImplementation((params) =>
      Promise.resolve(paginateSectors(all, params)),
    );
    renderWithProviders(<ListSectors />);
    expect(screen.getByTestId("spinner")).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText("Sector 01")).toBeInTheDocument();
      expect(screen.getByText("Sector 10")).toBeInTheDocument();
      expect(screen.getByTestId("pagination-link-2")).toBeInTheDocument();
    });
  });

  it("Should navigate between pages", async () => {
    const all = mockSectors(30);
    getAllSectorsMock.mockImplementation((params) =>
      Promise.resolve(paginateSectors(all, params)),
    );
    renderWithProviders(<ListSectors />);

    await waitFor(() => {
      expect(screen.getByTestId("pagination-link-1")).toBeInTheDocument();
      expect(screen.getByTestId("pagination-link-2")).toBeInTheDocument();
      expect(screen.getByTestId("pagination-link-3")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId("pagination-link-2"));
    await waitFor(() => {
      expect(screen.getByText("Sector 11")).toBeInTheDocument();
      expect(screen.getByText("Sector 20")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId("pagination-link-3"));
    await waitFor(() => {
      expect(screen.getByText("Sector 21")).toBeInTheDocument();
      expect(screen.getByText("Sector 30")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId("pagination-link-1"));
    await waitFor(() => {
      expect(screen.getByText("Sector 01")).toBeInTheDocument();
      expect(screen.getByText("Sector 10")).toBeInTheDocument();
    });
  });

  it("Filter the sectors by name", async () => {
    const all = mockSectors(5);
    getAllSectorsMock.mockImplementation((params) =>
      Promise.resolve(paginateSectors(all, params)),
    );
    renderWithProviders(<ListSectors />);
    const input = screen.getByPlaceholderText(/search/i);

    await userEvent.type(input, "Sector 01");
    await waitFor(() => {
      expect(screen.getByText("Sector 01")).toBeInTheDocument();
      expect(screen.queryByText("Sector 02")).not.toBeInTheDocument();
    });

    await userEvent.type(input, "Sector 10");
    await waitFor(() => {
      expect(screen.getByText("sectors_not_found")).toBeInTheDocument();
    });
  });

  it("Should delete a sector after confirmation", async () => {
    (Swal.fire as jest.Mock).mockResolvedValue({ isConfirmed: true });
    getAllSectorsMock
      .mockResolvedValueOnce(paginateSectors(mockSectors(1)))
      .mockResolvedValue(paginateSectors([]));
    renderWithProviders(<ListSectors />);

    await waitFor(
      async () => await userEvent.click(screen.getByTestId("delete-sector-01")),
    );

    expect(deleteSectorMock).toHaveBeenCalledWith("01");

    await waitFor(async () =>
      expect(screen.getByText("sectors_not_found")).toBeInTheDocument(),
    );
  });

  it("Should deactivate sector status", async () => {
    getAllSectorsMock
      .mockResolvedValueOnce(paginateSectors(mockSector(true)))
      .mockResolvedValue(paginateSectors(mockSector(false)));
    renderWithProviders(<ListSectors />);

    await waitFor(() => {
      expect(screen.getByTestId("sector-row")).toBeInTheDocument();
    });

    const sectorRow = screen.getByTestId("sector-row");
    expect(
      within(sectorRow).getByTestId("active-sector-status"),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByTestId("toggle-sector-status-01"));

    expect(upsertSectorMock).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "01",
        active: false,
      }),
    );

    await waitFor(() => {
      expect(
        within(screen.getByTestId("sector-row")).getByTestId(
          "inactive-sector-status",
        ),
      ).toBeInTheDocument();
    });
  });

  it("Should activate sector status", async () => {
    getAllSectorsMock
      .mockResolvedValueOnce(paginateSectors(mockSector(false)))
      .mockResolvedValue(paginateSectors(mockSector(true)));
    renderWithProviders(<ListSectors />);

    await waitFor(() => {
      expect(screen.getByTestId("sector-row")).toBeInTheDocument();
    });

    const sectorRow = screen.getByTestId("sector-row");

    expect(
      within(sectorRow).getByTestId("inactive-sector-status"),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByTestId("toggle-sector-status-01"));

    expect(upsertSectorMock).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "01",
        active: true,
      }),
    );

    await waitFor(() => {
      expect(
        within(screen.getByTestId("sector-row")).getByTestId(
          "active-sector-status",
        ),
      ).toBeInTheDocument();
    });
  });

  it("Should open the sector's edit modal", async () => {
    getAllSectorsMock.mockResolvedValue(paginateSectors(mockSectors(1)));
    renderWithProviders(<ListSectors />);

    await waitFor(async () => {
      const sectorCard = screen.getAllByTestId("sector-row")[0];
      await userEvent.click(sectorCard);
    });
  });

  it("Should cancel the deletion of a sector", async () => {
    (Swal.fire as jest.Mock).mockResolvedValue({ isConfirmed: false });
    getAllSectorsMock.mockResolvedValue(paginateSectors(mockSectors(1)));
    renderWithProviders(<ListSectors />);

    await waitFor(async () => {
      await userEvent.click(screen.getByTestId("delete-sector-01"));
      expect(deleteSectorMock).not.toHaveBeenCalled();
      expect(screen.getByText("Sector 01")).toBeInTheDocument();
    });
  });

  it("Should export every sector, the current page, and the selection", async () => {
    const all = mockSectors();
    getAllSectorsMock.mockImplementation((params) =>
      Promise.resolve(paginateSectors(all, params)),
    );
    renderWithProviders(<ListSectors />);

    await waitFor(() => {
      expect(screen.getByText("Sector 01")).toBeInTheDocument();
    });

    await userEvent.click(screen.getByTestId("select-sector-01"));

    await userEvent.click(screen.getByTestId("export-menu-sectors"));
    await userEvent.click(screen.getByRole("menuitem", { name: "all" }));

    await userEvent.click(screen.getByTestId("export-menu-sectors"));
    await userEvent.click(
      screen.getByRole("menuitem", { name: "current_page" }),
    );

    await userEvent.click(screen.getByTestId("export-menu-sectors"));
    await userEvent.click(screen.getByRole("menuitem", { name: "selected" }));

    expect(exportAllMock).toHaveBeenCalledWith(
      expect.objectContaining({ locale: "en" }),
    );

    const exportedPage = exportCurrentPageMock.mock.calls[0][0].data;
    expect(exportedPage).toHaveLength(10);
    expect(exportedPage.map((item: { id: string }) => item.id)).toEqual(
      expect.arrayContaining(["01", "10"]),
    );
    expect(exportedPage.map((item: { id: string }) => item.id)).not.toContain(
      "11",
    );

    expect(exportSelectedMock).toHaveBeenCalledWith(
      expect.objectContaining({ dataIds: ["01"] }),
    );
  });

  it("Should open the sector's create modal", async () => {
    getAllSectorsMock.mockResolvedValue(paginateSectors([]));
    renderWithProviders(<ListSectors />);

    await userEvent.click(screen.getByTestId("create-sector"));
    expect(await screen.findByText("sector_details")).toBeInTheDocument();
  });
});
