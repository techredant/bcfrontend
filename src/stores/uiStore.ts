import { create } from "zustand";

export type ComposeTarget =
  | { type: "home" }
  | {
      type: "group";
      id: string;
      name: string;
      privacy: "public" | "private";
    };

const homeTarget: ComposeTarget = { type: "home" };

type UiState = {
  composeOpen: boolean;
  composeSeed: string;
  composeTarget: ComposeTarget;
  rightPanelCollapsed: boolean;
  activeChatChannelId: string | null;
  searchQuery: string;
  setComposeOpen: (open: boolean) => void;
  openCompose: (seed?: string) => void;
  openGroupCompose: (group: {
    id: string;
    name: string;
    privacy: "public" | "private";
  }) => void;
  setComposeTarget: (target: ComposeTarget) => void;
  consumeComposeSeed: () => string;
  setRightPanelCollapsed: (collapsed: boolean) => void;
  setActiveChatChannelId: (id: string | null) => void;
  setSearchQuery: (q: string) => void;
};

export const useUiStore = create<UiState>((set, get) => ({
  composeOpen: false,
  composeSeed: "",
  composeTarget: homeTarget,
  rightPanelCollapsed: false,
  activeChatChannelId: null,
  searchQuery: "",
  setComposeOpen: (composeOpen) =>
    set({ composeOpen, composeTarget: homeTarget }),
  openCompose: (seed = "") =>
    set({ composeOpen: true, composeSeed: seed, composeTarget: homeTarget }),
  openGroupCompose: (group) =>
    set({
      composeOpen: true,
      composeTarget: {
        type: "group",
        id: group.id,
        name: group.name,
        privacy: group.privacy,
      },
    }),
  setComposeTarget: (composeTarget) => set({ composeTarget }),
  consumeComposeSeed: () => {
    const seed = get().composeSeed;
    if (seed) set({ composeSeed: "" });
    return seed;
  },
  setRightPanelCollapsed: (rightPanelCollapsed) =>
    set({ rightPanelCollapsed }),
  setActiveChatChannelId: (activeChatChannelId) =>
    set({ activeChatChannelId }),
  setSearchQuery: (searchQuery) => set({ searchQuery }),
}));
