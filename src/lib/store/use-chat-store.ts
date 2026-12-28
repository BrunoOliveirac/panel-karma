import { create } from "zustand";

interface ChatStore {
  activeChatId: string | null;
  setActiveChatId: (chatId: string | null) => void;
  reset: () => void;
}

/**
 * Pure UI state for the chat screen (which conversation is currently open).
 * Server state such as unread count, chat lists, and messages lives in React Query.
 */
export const useChatStore = create<ChatStore>((set) => ({
  activeChatId: null,
  setActiveChatId: (chatId) => set({ activeChatId: chatId }),
  reset: () => set({ activeChatId: null }),
}));
