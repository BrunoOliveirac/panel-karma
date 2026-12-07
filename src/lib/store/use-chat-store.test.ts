import { useChatStore } from "./use-chat-store";

describe("useChatStore", () => {
  beforeEach(() => {
    useChatStore.getState().reset();
  });

  it("increments unread chats count when user is outside the chat screen", () => {
    const first = useChatStore
      .getState()
      .handleIncomingUnreadCount("chat-member", 1, false);
    expect(first.shouldAutoMarkRead).toBe(false);
    expect(useChatStore.getState().unreadChatsCount).toBe(1);

    const second = useChatStore
      .getState()
      .handleIncomingUnreadCount("chat-ticket-1", 2, false);
    expect(second.shouldAutoMarkRead).toBe(false);
    expect(useChatStore.getState().unreadChatsCount).toBe(2);
  });

  it("does not increment and requests auto-read when message arrives in the active chat", () => {
    useChatStore.getState().setUnreadChatsCount(1);
    useChatStore.getState().setActiveChatId("chat-A");

    const result = useChatStore
      .getState()
      .handleIncomingUnreadCount("chat-A", 2, false);

    expect(result.shouldAutoMarkRead).toBe(true);
    expect(useChatStore.getState().unreadChatsCount).toBe(1);
  });

  it("increments unread chats count when on chat screen but message arrives from another conversation", () => {
    useChatStore.getState().setUnreadChatsCount(0);
    useChatStore.getState().setActiveChatId("chat-A");

    const result = useChatStore
      .getState()
      .handleIncomingUnreadCount("chat-B", 1, false);

    expect(result.shouldAutoMarkRead).toBe(false);
    expect(useChatStore.getState().unreadChatsCount).toBe(1);
  });

  it("never triggers auto-read for messages sent by the user themselves", () => {
    useChatStore.getState().setActiveChatId("chat-A");

    const result = useChatStore
      .getState()
      .handleIncomingUnreadCount("chat-A", 0, true);

    expect(result.shouldAutoMarkRead).toBe(false);
    expect(useChatStore.getState().unreadChatsCount).toBe(0);
  });
});

