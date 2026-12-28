import { useChatStore } from "./use-chat-store";

describe("useChatStore", () => {
  beforeEach(() => {
    useChatStore.getState().reset();
  });

  it("tracks the active chat id and resets to null", () => {
    expect(useChatStore.getState().activeChatId).toBeNull();

    useChatStore.getState().setActiveChatId("chat-A");
    expect(useChatStore.getState().activeChatId).toBe("chat-A");

    useChatStore.getState().reset();
    expect(useChatStore.getState().activeChatId).toBeNull();
  });
});
