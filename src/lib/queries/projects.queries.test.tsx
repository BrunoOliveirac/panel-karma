import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { Pagination } from "../interfaces/pagination";
import { Project } from "../models/project";
import { useToggleProjectActiveMutation } from "./projects.queries";
import { projectKeys } from "./query-keys";

const toggleProjectActiveMock = jest.fn();

jest.mock("../services/project.service", () => ({
  ProjectService: jest.fn().mockImplementation(() => ({
    toggleProjectActive: (...args: unknown[]) =>
      toggleProjectActiveMock(...args),
  })),
}));

const sampleProject = {
  id: "p1",
  name: "Karma",
  active: true,
  createdAt: "2026-01-01T00:00:00.000Z",
} as Project;

const listKey = projectKeys.list({
  page: 1,
  pageSize: 10,
  query: "",
  clientId: undefined,
});

describe("useToggleProjectActiveMutation", () => {
  let queryClient: QueryClient;

  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client: queryClient }, children);

  beforeEach(() => {
    jest.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    queryClient.setQueryData<Pagination<Project>>(listKey, {
      items: [sampleProject],
      totalPages: 1,
      total: 1,
    });
  });

  it("optimistically toggles project active status and rolls back on error", async () => {
    let rejectMutation!: (error: Error) => void;
    toggleProjectActiveMock.mockImplementationOnce(
      () =>
        new Promise((_resolve, reject) => {
          rejectMutation = reject;
        }),
    );

    const { result } = renderHook(() => useToggleProjectActiveMutation(), {
      wrapper,
    });

    let mutationPromise!: Promise<void>;
    act(() => {
      mutationPromise = result.current
        .mutateAsync("p1")
        .catch(() => undefined);
    });

    await waitFor(() => {
      const cached = queryClient.getQueryData<Pagination<Project>>(listKey);
      expect(cached?.items[0].active).toBe(false);
    });

    await act(async () => {
      rejectMutation(new Error("server error"));
      await mutationPromise;
    });

    const rolledBack = queryClient.getQueryData<Pagination<Project>>(listKey);
    expect(rolledBack?.items[0].active).toBe(true);
  });
});

