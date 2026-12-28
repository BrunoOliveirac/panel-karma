import { ChatStatusEnum } from "../enums/chat-status.enum";
import { ChatTypeEnum } from "../enums/chat-type.enum";
import { NotificationStatus } from "../models/notification";
import { TicketListParams } from "../models/ticket";

export const authKeys = {
  all: ["auth"] as const,
};

export const sectorKeys = {
  all: ["sectors"] as const,
  list: () => [...sectorKeys.all, "list"] as const,
  active: () => [...sectorKeys.all, "active"] as const,
};

export const clientKeys = {
  all: ["clients"] as const,
  list: () => [...clientKeys.all, "list"] as const,
};

export const projectKeys = {
  all: ["projects"] as const,
  list: () => [...projectKeys.all, "list"] as const,
  active: () => [...projectKeys.all, "active"] as const,
};

export const memberKeys = {
  all: ["members"] as const,
  lists: () => [...memberKeys.all, "list"] as const,
  list: (filters: { query: string; page: number }) =>
    [...memberKeys.lists(), filters] as const,
  linkedProjects: (memberId: string) =>
    [...memberKeys.all, "linked-projects", memberId] as const,
};

export const supportKeys = {
  all: ["supports"] as const,
  list: () => [...supportKeys.all, "list"] as const,
};

export const notificationKeys = {
  all: ["notifications"] as const,
  latest: () => [...notificationKeys.all, "latest"] as const,
  lists: () => [...notificationKeys.all, "list"] as const,
  list: (filters: { query: string; status: NotificationStatus }) =>
    [...notificationKeys.lists(), filters] as const,
};

export const ticketKeys = {
  all: ["tickets"] as const,
  counts: () => [...ticketKeys.all, "counts"] as const,
  lists: () => [...ticketKeys.all, "list"] as const,
  list: (
    filters: Omit<TicketListParams, "pageSize"> & { pageSize?: number },
  ) => [...ticketKeys.lists(), filters] as const,
};

export const chatKeys = {
  all: ["chats"] as const,
  unreadCount: () => [...chatKeys.all, "unread-count"] as const,
  contacts: () => [...chatKeys.all, "contacts"] as const,
  lists: () => [...chatKeys.all, "list"] as const,
  list: (filters: {
    status?: ChatStatusEnum;
    type?: ChatTypeEnum;
    query?: string;
  }) => [...chatKeys.lists(), filters] as const,
  messages: (chatId: string) => [...chatKeys.all, "messages", chatId] as const,
};

