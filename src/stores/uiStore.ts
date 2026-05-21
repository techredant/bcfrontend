import { create } from "zustand";

type UiState = {
  composeOpen: boolean;
  rightPanelCollapsed: boolean;
  activeChatChannelId: string | null;
  searchQuery: string;
  setComposeOpen: (open: boolean) => void;
  setRightPanelCollapsed: (collapsed: boolean) => void;
  setActiveChatChannelId: (id: string | null) => void;
  setSearchQuery: (q: string) => void;
};

export const useUiStore = create<UiState>((set) => ({
  composeOpen: false,
  rightPanelCollapsed: false,
  activeChatChannelId: null,
  searchQuery: "",
  setComposeOpen: (composeOpen) => set({ composeOpen }),
  setRightPanelCollapsed: (rightPanelCollapsed) =>
    set({ rightPanelCollapsed }),
  setActiveChatChannelId: (activeChatChannelId) =>
    set({ activeChatChannelId }),
  setSearchQuery: (searchQuery) => set({ searchQuery }),
}));
