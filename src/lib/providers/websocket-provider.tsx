"use client";

import { useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { handleUnauthorizedSession } from "../client/session";
import { UserTypeEnum } from "../enums/user-type.enum";
import { useCurrentUser } from "../hooks/use-auth";
import { chatKeys } from "../queries/query-keys";
import { chatService } from "../services/chat.service";
import { useChatStore } from "../store/use-chat-store";
import {
  WsClientEventMap,
  WsClientEventType,
  WsConnectionStatus,
  WsEnvelope,
  WsServerEventMap,
  WsServerEventType,
} from "../ws/ws-types";

type EventHandler<T = unknown> = (payload: T, envelope: WsEnvelope<T>) => void;

interface WebSocketContextValue {
  status: WsConnectionStatus;
  send: <K extends WsClientEventType>(
    type: K,
    payload: WsClientEventMap[K],
    requestId?: string,
  ) => boolean;
  subscribe: <K extends WsServerEventType>(
    type: K,
    handler: EventHandler<WsServerEventMap[K]>,
  ) => () => void;
}

const WebSocketContext = createContext<WebSocketContextValue | null>(null);

const PING_INTERVAL_MS = 25_000;
const INITIAL_RETRY_MS = 1_000;
const MAX_RETRY_MS = 30_000;

function getWebSocketBaseUrl(): string {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";
  return apiUrl.replace(/^http(s?):\/\//i, "ws$1://").replace(/\/+$/, "");
}

export function WebSocketProvider({ children }: { children: React.ReactNode }) {
  const user = useCurrentUser();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<WsConnectionStatus>("disconnected");

  const socketRef = useRef<WebSocket | null>(null);
  const listenersRef = useRef<Map<string, Set<EventHandler>>>(new Map());

  const send = useCallback(
    <K extends WsClientEventType>(
      type: K,
      payload: WsClientEventMap[K],
      requestId?: string,
    ): boolean => {
      const ws = socketRef.current;
      if (!ws || ws.readyState !== WebSocket.OPEN) {
        return false;
      }

      const envelope: WsEnvelope<WsClientEventMap[K]> = {
        type,
        payload,
        requestId: requestId ?? null,
        timestamp: new Date().toISOString(),
      };

      ws.send(JSON.stringify(envelope));
      return true;
    },
    [],
  );

  const subscribe = useCallback(
    <K extends WsServerEventType>(
      type: K,
      handler: EventHandler<WsServerEventMap[K]>,
    ): (() => void) => {
      const map = listenersRef.current;
      const set = map.get(type) ?? new Set<EventHandler>();
      set.add(handler as EventHandler);
      map.set(type, set);

      return () => {
        const current = map.get(type);
        if (!current) return;
        current.delete(handler as EventHandler);
        if (current.size === 0) {
          map.delete(type);
        }
      };
    },
    [],
  );

  // Hydrate initial unread chats count and sync global chat unread events into React Query
  useEffect(() => {
    if (!user || user.type === UserTypeEnum.ADMIN) {
      useChatStore.getState().reset();
      return;
    }

    let cancelled = false;
    chatService
      .getUnreadCount()
      .then((count) => {
        if (!cancelled) {
          queryClient.setQueryData<number>(
            chatKeys.unreadCount(),
            Math.max(0, count),
          );
        }
      })
      .catch(() => {
        // Ignore transient startup errors; WS reconnect will resync
      });

    const handleIncomingUnread = (
      chatId: string,
      serverUnreadChatsCount: number,
      isFromSelf: boolean,
    ) => {
      const { activeChatId } = useChatStore.getState();
      const isViewingThisChat =
        activeChatId !== null && activeChatId === chatId;

      if (isViewingThisChat && !isFromSelf) {
        if (!send("chat.read", { chatId })) {
          chatService
            .markAsRead(chatId)
            .then((count) =>
              queryClient.setQueryData<number>(
                chatKeys.unreadCount(),
                Math.max(0, count),
              ),
            )
            .catch(() => undefined);
        }
        return;
      }

      queryClient.setQueryData<number>(
        chatKeys.unreadCount(),
        Math.max(0, serverUnreadChatsCount),
      );
    };

    const unsubCreated = subscribe("chat.created", (event) => {
      handleIncomingUnread(event.chat.id, event.unreadChatsCount, false);
    });

    const unsubMessage = subscribe("chat.message.created", (event) => {
      const isFromSelf = event.message.senderId === user.id;
      handleIncomingUnread(event.chatId, event.unreadChatsCount, isFromSelf);
    });

    const unsubRead = subscribe("chat.read.updated", (event) => {
      queryClient.setQueryData<number>(
        chatKeys.unreadCount(),
        Math.max(0, event.unreadChatsCount),
      );
    });

    return () => {
      cancelled = true;
      unsubCreated();
      unsubMessage();
      unsubRead();
    };
  }, [queryClient, user, subscribe, send]);

  // Manage single global WebSocket connection with exponential backoff
  useEffect(() => {
    if (!user) {
      return;
    }

    let isCancelled = false;
    let retryDelay = INITIAL_RETRY_MS;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let pingTimer: ReturnType<typeof setInterval> | null = null;
    let abortController: AbortController | null = null;

    const clearTimers = () => {
      if (retryTimer) {
        clearTimeout(retryTimer);
        retryTimer = null;
      }
      if (pingTimer) {
        clearInterval(pingTimer);
        pingTimer = null;
      }
    };

    const scheduleReconnect = () => {
      if (isCancelled) return;
      clearTimers();
      setStatus("disconnected");
      const delay = retryDelay;
      retryDelay = Math.min(retryDelay * 2, MAX_RETRY_MS);
      retryTimer = setTimeout(() => {
        connect();
      }, delay);
    };

    const connect = async () => {
      if (isCancelled) return;
      setStatus("connecting");
      abortController = new AbortController();

      try {
        const response = await fetch("/api/backend/ws/ticket", {
          method: "POST",
          signal: abortController.signal,
        });

        if (response.status === 401) {
          isCancelled = true;
          clearTimers();
          setStatus("disconnected");
          void handleUnauthorizedSession();
          return;
        }

        if (response.status === 403) {
          isCancelled = true;
          clearTimers();
          setStatus("disconnected");
          return;
        }

        if (!response.ok) {
          scheduleReconnect();
          return;
        }

        const data = (await response.json()) as { ticket?: string };
        if (isCancelled || !data.ticket) {
          scheduleReconnect();
          return;
        }

        const url = `${getWebSocketBaseUrl()}/ws?ticket=${encodeURIComponent(data.ticket)}`;
        const ws = new WebSocket(url);
        socketRef.current = ws;

        ws.onopen = () => {
          if (isCancelled) {
            ws.close();
            return;
          }
          retryDelay = INITIAL_RETRY_MS;
          setStatus("connected");

          if (user.type !== UserTypeEnum.ADMIN) {
            void queryClient.invalidateQueries({ queryKey: chatKeys.all });
          }

          pingTimer = setInterval(() => {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(
                JSON.stringify({
                  type: "ping",
                  payload: {},
                  timestamp: new Date().toISOString(),
                }),
              );
            }
          }, PING_INTERVAL_MS);
        };

        ws.onmessage = (event) => {
          if (isCancelled) return;
          try {
            const parsed = JSON.parse(String(event.data)) as WsEnvelope;
            if (!parsed?.type) return;
            const handlers = listenersRef.current.get(parsed.type);
            if (!handlers) return;
            handlers.forEach((handler) => handler(parsed.payload, parsed));
          } catch {
            // Ignore non-JSON frames
          }
        };

        ws.onclose = () => {
          if (socketRef.current === ws) {
            socketRef.current = null;
          }
          scheduleReconnect();
        };

        ws.onerror = () => {
          ws.close();
        };
      } catch {
        if (!isCancelled) {
          scheduleReconnect();
        }
      }
    };

    connect();

    return () => {
      isCancelled = true;
      clearTimers();
      abortController?.abort();
      socketRef.current?.close();
      socketRef.current = null;
    };
  }, [queryClient, user]);

  const effectiveStatus: WsConnectionStatus = user ? status : "disconnected";

  const value = useMemo<WebSocketContextValue>(
    () => ({ status: effectiveStatus, send, subscribe }),
    [effectiveStatus, send, subscribe],
  );

  return (
    <WebSocketContext.Provider value={value}>
      {children}
    </WebSocketContext.Provider>
  );
}

export function useWebSocket(): WebSocketContextValue {
  const context = useContext(WebSocketContext);
  if (!context) {
    throw new Error("useWebSocket must be used within a WebSocketProvider");
  }
  return context;
}
