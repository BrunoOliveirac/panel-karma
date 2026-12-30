import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { Pagination } from "../interfaces/pagination";
import { Client } from "../models/client";
import { useToggleClientFavoriteMutation } from "./clients.queries";
import { clientKeys } from "./query-keys";

const toggleFavoriteMock = jest.fn();

jest.mock("../services/client.service", () => ({
  ClientService: jest.fn().mockImplementation(() => ({
    toggleFavorite: (...args: unknown[]) => toggleFavoriteMock(...args),
  })),
}));

const sampleClient = {
  id: "c1",
  name: "Acme",
  email: "acme@example.com",
  phone: "123",
  budget: 1000,
  favorite: false,
  active: true,
  createdAt: "2026-01-01T00:00:00.000Z",
} as Client;

const listKey = clientKeys.list({
  page: 1,
  pageSize: 10,
  query: "",
  favorite: undefined,
});

describe("useToggleClientFavoriteMutation", () => {
  let queryClient: QueryClient;

  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client: queryClient }, children);

  beforeEach(() => {
    jest.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    queryClient.setQueryData<Pagination<Client>>(listKey, {
      items: [sampleClient],
      totalPages: 1,
      total: 1,
    });
  });

  it("optimistically toggles favorite and rolls back on error", async () => {
    let rejectMutation!: (error: Error) => void;
    toggleFavoriteMock.mockImplementationOnce(
      () =>
        new Promise((_resolve, reject) => {
          rejectMutation = reject;
        }),
    );

    const { result } = renderHook(() => useToggleClientFavoriteMutation(), {
      wrapper,
    });

    let mutationPromise!: Promise<void>;
    act(() => {
      mutationPromise = result.current
        .mutateAsync({ clientId: "c1", favorite: true })
        .catch(() => undefined);
    });

    await waitFor(() => {
      const cached = queryClient.getQueryData<Pagination<Client>>(listKey);
      expect(cached?.items[0].favorite).toBe(true);
    });

    await act(async () => {
      rejectMutation(new Error("network error"));
      await mutationPromise;
    });

    const rolledBack = queryClient.getQueryData<Pagination<Client>>(listKey);
    expect(rolledBack?.items[0].favorite).toBe(false);
  });
});

