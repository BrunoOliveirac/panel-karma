import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { runSessionCleanups } from "@/lib/client/session";
import { TicketStatusEnum } from "@/lib/enums/ticket-status.enum";
import {
  clearMockLoggedUser,
  setMockLoggedUser,
} from "@/lib/mocks/logged-user.mock";
import { stopTicketSession, useTicketStream } from "./use-ticket-stream";

class MockEventSource {
  static instances: MockEventSource[] = [];
  url: string;
  onmessage: ((event: MessageEvent<string>) => void) | null = null;
  onopen: (() => void) | null = null;
  listeners = new Map<string, Array<(event: MessageEvent<string>) => void>>();
  close = jest.fn();

  constructor(url: string) {
    this.url = url;
    MockEventSource.instances.push(this);
  }

  addEventListener(
    type: string,
    handler: (event: MessageEvent<string>) => void,
  ) {
    const handlers = this.listeners.get(type) ?? [];
    handlers.push(handler);
    this.listeners.set(type, handlers);
  }

  emit(type: string, data: string) {
    const event = { data } as MessageEvent<string>;
    if (type === "message") this.onmessage?.(event);
    this.listeners.get(type)?.forEach((handler) => handler(event));
  }

  open() {
    this.onopen?.();
  }
}

const streamedTicket = {
  id: "t1",
  title: "Help",
  description: "Details",
  status: TicketStatusEnum.OPEN,
  userId: "u1",
  updatedAt: "2026-01-02T00:00:00.000Z",
};

describe("useTicketStream", () => {
  const originalEventSource = global.EventSource;
  let queryClient: QueryClient;

  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client: queryClient }, children);

  beforeEach(() => {
    stopTicketSession();
    clearMockLoggedUser();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    MockEventSource.instances = [];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    global.EventSource = MockEventSource as any;
    setMockLoggedUser();
  });

  afterEach(() => {
    stopTicketSession();
    clearMockLoggedUser();
    global.EventSource = originalEventSource;
  });

  it("opens a single stream for a logged user", () => {
    renderHook(() => useTicketStream(), { wrapper });
    renderHook(() => useTicketStream(), { wrapper });

    expect(MockEventSource.instances).toHaveLength(1);
    expect(MockEventSource.instances[0]?.url).toBe("/api/tickets/stream");
  });

  it("does not open a stream without a logged user", () => {
    clearMockLoggedUser();

    renderHook(() => useTicketStream(), { wrapper });

    expect(MockEventSource.instances).toHaveLength(0);
  });

  it("delivers a parsed ticket from the ticket event", () => {
    const { result } = renderHook(() => useTicketStream(), { wrapper });
    const listener = jest.fn();

    act(() => {
      result.current.subscribeToTicket(listener);
    });

    act(() => {
      MockEventSource.instances[0].emit(
        "ticket",
        JSON.stringify(streamedTicket),
      );
    });

    expect(listener).toHaveBeenCalledWith({
      ticket: expect.objectContaining({
        id: "t1",
        status: TicketStatusEnum.OPEN,
      }),
      previousStatus: null,
    });
  });

  it("reads a ticket nested under ticket or data", () => {
    const { result } = renderHook(() => useTicketStream(), { wrapper });
    const listener = jest.fn();

    act(() => {
      result.current.subscribeToTicket(listener);
    });

    act(() => {
      MockEventSource.instances[0].emit(
        "ticket",
        JSON.stringify({ data: streamedTicket }),
      );
    });

    expect(listener).toHaveBeenCalledWith({
      ticket: expect.objectContaining({ id: "t1" }),
      previousStatus: null,
    });

    act(() => {
      MockEventSource.instances[0].emit(
        "ticket",
        JSON.stringify({ ticket: { ...streamedTicket, id: "t2" } }),
      );
    });

    expect(listener).toHaveBeenLastCalledWith({
      ticket: expect.objectContaining({ id: "t2" }),
      previousStatus: null,
    });
  });

  it("reads previousStatus next to a nested ticket", () => {
    const { result } = renderHook(() => useTicketStream(), { wrapper });
    const listener = jest.fn();

    act(() => {
      result.current.subscribeToTicket(listener);
    });

    act(() => {
      MockEventSource.instances[0].emit(
        "ticket",
        JSON.stringify({
          previousStatus: TicketStatusEnum.OPEN,
          ticket: streamedTicket,
        }),
      );
    });

    expect(listener).toHaveBeenCalledWith({
      ticket: expect.objectContaining({ id: "t1" }),
      previousStatus: TicketStatusEnum.OPEN,
    });
  });

  it("ignores invalid streamed payloads", () => {
    const { result } = renderHook(() => useTicketStream(), { wrapper });
    const listener = jest.fn();

    act(() => {
      result.current.subscribeToTicket(listener);
    });

    act(() => {
      MockEventSource.instances[0].emit("ticket", "not-json");
      MockEventSource.instances[0].emit("ticket", JSON.stringify({ id: "t1" }));
    });

    expect(listener).not.toHaveBeenCalled();
  });

  it("asks for a list reload only after the connection reopens", () => {
    const { result } = renderHook(() => useTicketStream(), { wrapper });
    const listener = jest.fn();

    act(() => {
      result.current.subscribeToResync(listener);
    });

    act(() => {
      MockEventSource.instances[0].open();
    });

    expect(listener).not.toHaveBeenCalled();

    act(() => {
      MockEventSource.instances[0].open();
    });

    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("closes the stream on session cleanup and opens a new one after the next login", () => {
    const { rerender } = renderHook(() => useTicketStream(), { wrapper });
    const source = MockEventSource.instances[0];

    act(() => {
      runSessionCleanups();
      clearMockLoggedUser();
    });
    rerender();

    expect(source.close).toHaveBeenCalled();

    act(() => {
      setMockLoggedUser();
    });
    rerender();

    expect(MockEventSource.instances).toHaveLength(2);
    expect(MockEventSource.instances[1]?.url).toBe("/api/tickets/stream");
  });

  it("closes the stream only after the last consumer unmounts", () => {
    const first = renderHook(() => useTicketStream(), { wrapper });
    const second = renderHook(() => useTicketStream(), { wrapper });
    const source = MockEventSource.instances[0];

    first.unmount();
    expect(source.close).not.toHaveBeenCalled();

    second.unmount();
    expect(source.close).toHaveBeenCalledTimes(1);
  });
});
