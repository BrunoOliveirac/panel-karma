import { create } from "zustand";

interface ChatStore {
  unreadChatsCount: number;
  activeChatId: string | null;
  setUnreadChatsCount: (count: number) => void;
  setActiveChatId: (chatId: string | null) => void;
  handleIncomingUnreadCount: (
    chatId: string,
    serverUnreadChatsCount: number,
    isFromSelf: boolean,
  ) => { shouldAutoMarkRead: boolean };
  reset: () => void;
}

export const useChatStore = create<ChatStore>((set, get) => ({
  unreadChatsCount: 0,
  activeChatId: null,

  setUnreadChatsCount: (count) =>
    set({ unreadChatsCount: Math.max(0, count) }),

  setActiveChatId: (chatId) => set({ activeChatId: chatId }),

  handleIncomingUnreadCount: (chatId, serverUnreadChatsCount, isFromSelf) => {
    const { activeChatId } = get();
    const isViewingThisChat = activeChatId !== null && activeChatId === chatId;

    if (isViewingThisChat && !isFromSelf) {
      return { shouldAutoMarkRead: true };
    }

    set({ unreadChatsCount: Math.max(0, serverUnreadChatsCount) });
    return { shouldAutoMarkRead: false };
  },

  reset: () => set({ unreadChatsCount: 0, activeChatId: null }),
}));

