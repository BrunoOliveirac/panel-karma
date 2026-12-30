import { ChatStatusEnum } from "@/lib/enums/chat-status.enum";
import { ChatTypeEnum } from "@/lib/enums/chat-type.enum";
import { apiMock } from "@/lib/mocks/api.mock";
import { ChatService } from "./chat.service";

jest.mock("@/lib/client/axios", () => ({
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  api: require("@/lib/mocks/api.mock").apiMock,
}));

describe("ChatService", () => {
  const service = new ChatService();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("lists chats with trimmed query and filters", async () => {
    apiMock.get.mockResolvedValue({ data: [] });

    await service.listChats({
      status: ChatStatusEnum.OPEN,
      type: ChatTypeEnum.TICKET,
      query: "  printer  ",
    });

    expect(apiMock.get).toHaveBeenCalledWith("/chats", {
      params: {
        status: ChatStatusEnum.OPEN,
        type: ChatTypeEnum.TICKET,
        query: "printer",
      },
    });
  });

  it("returns unread chats count and defaults to zero when missing", async () => {
    apiMock.get.mockResolvedValueOnce({ data: { count: 3 } });
    await expect(service.getUnreadCount()).resolves.toBe(3);

    apiMock.get.mockResolvedValueOnce({ data: {} });
    await expect(service.getUnreadCount()).resolves.toBe(0);
    expect(apiMock.get).toHaveBeenCalledWith("/chats/unread-count");
  });

  it("lists contacts, opens direct chat, and fetches chat by ticket id", async () => {
    apiMock.get.mockResolvedValue({ data: [] });
    apiMock.post.mockResolvedValue({ data: { id: "chat-1" } });

    await service.listContacts();
    await service.openOrCreateDirectChat("user-2");
    await service.getByTicketId("ticket/1");

    expect(apiMock.get).toHaveBeenCalledWith("/chats/contacts");
    expect(apiMock.post).toHaveBeenCalledWith("/chats/direct", {
      targetUserId: "user-2",
    });
    expect(apiMock.get).toHaveBeenCalledWith("/chats/by-ticket/ticket%2F1");
  });

  it("lists messages, sends a message, and marks chat as read", async () => {
    apiMock.get.mockResolvedValue({
      data: { items: [], hasMore: false, nextCursor: null },
    });
    apiMock.post.mockResolvedValue({ data: { id: "msg-1" } });
    apiMock.patch.mockResolvedValue({ data: { count: 1 } });

    await service.listMessages("chat-1", "cursor-1", 20);
    await service.sendMessage("chat-1", { text: "Hello" });
    const remaining = await service.markAsRead("chat-1");

    expect(apiMock.get).toHaveBeenCalledWith("/chats/chat-1/messages", {
      params: { cursor: "cursor-1", pageSize: 20 },
    });
    expect(apiMock.post).toHaveBeenCalledWith("/chats/chat-1/messages", {
      text: "Hello",
    });
    expect(apiMock.patch).toHaveBeenCalledWith("/chats/chat-1/read");
    expect(remaining).toBe(1);
  });
});

