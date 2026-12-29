import { UserTypeEnum } from "@/lib/enums/user-type.enum";
import { authKeys } from "@/lib/queries/query-keys";
import { getServerAuth } from "@/lib/server/server-auth";
import { DehydratedState } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { redirect } from "next/navigation";
import ProtectedLayout from "./layout";

let capturedHydrationState: DehydratedState | undefined;

jest.mock("next/navigation", () => ({
  redirect: jest.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));

jest.mock("@/lib/server/server-auth", () => ({
  getServerAuth: jest.fn(),
}));

jest.mock("@tanstack/react-query", () => {
  const actual = jest.requireActual("@tanstack/react-query");
  return {
    ...actual,
    HydrationBoundary: ({
      state,
      children,
    }: {
      state: DehydratedState;
      children: React.ReactNode;
    }) => {
      capturedHydrationState = state;
      return <div data-slot="hydration-boundary">{children}</div>;
    },
  };
});

jest.mock("./protected-shell", () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => (
    <div data-slot="protected-shell">{children}</div>
  ),
}));

const user = {
  id: "01",
  name: "Test User",
  email: "user@email.com",
  type: UserTypeEnum.USER,
};

describe("ProtectedLayout (Server Component)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    capturedHydrationState = undefined;
  });

  it("redirects to /login when server auth is unauthenticated", async () => {
    jest
      .mocked(getServerAuth)
      .mockResolvedValue({ status: "unauthenticated" });

    await expect(
      ProtectedLayout({ children: <p>secret</p> }),
    ).rejects.toThrow("NEXT_REDIRECT:/login");
    expect(redirect).toHaveBeenCalledWith("/login");
  });

  it("hydrates the auth query in HydrationBoundary when authenticated", async () => {
    jest.mocked(getServerAuth).mockResolvedValue({
      status: "authenticated",
      auth: { user, locale: "pt-br" },
    });

    const element = await ProtectedLayout({ children: <p>secret</p> });
    render(element);

    expect(screen.getByTestId("hydration-boundary")).toBeInTheDocument();
    expect(screen.getByTestId("protected-shell")).toBeInTheDocument();
    expect(screen.getByText("secret")).toBeInTheDocument();

    const authQuery = capturedHydrationState?.queries.find(
      (q) => JSON.stringify(q.queryKey) === JSON.stringify(authKeys.all),
    );
    expect(authQuery?.state.data).toEqual({ user, locale: "pt-br" });
  });

  it("renders empty HydrationBoundary when access token needs client BFF refresh", async () => {
    jest.mocked(getServerAuth).mockResolvedValue({ status: "needs_refresh" });

    const element = await ProtectedLayout({ children: <p>secret</p> });
    render(element);

    expect(screen.getByTestId("protected-shell")).toBeInTheDocument();
    expect(capturedHydrationState?.queries).toHaveLength(0);
  });
});
