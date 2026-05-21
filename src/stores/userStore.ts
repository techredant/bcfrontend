import { create } from "zustand";
import type { AppUser, Level } from "@/types/user";

type UserState = {
  userDetails: AppUser | null;
  isLoadingUser: boolean;
  currentLevel: Level | null;
  setUserDetails: (user: AppUser | null) => void;
  setLoadingUser: (loading: boolean) => void;
  setCurrentLevel: (level: Level | null) => void;
  updateUserDetails: (patch: Partial<AppUser>) => void;
};

export const useUserStore = create<UserState>((set) => ({
  userDetails: null,
  isLoadingUser: false,
  currentLevel: null,
  setUserDetails: (userDetails) => set({ userDetails }),
  setLoadingUser: (isLoadingUser) => set({ isLoadingUser }),
  setCurrentLevel: (currentLevel) => set({ currentLevel }),
  updateUserDetails: (patch) =>
    set((s) => ({
      userDetails: s.userDetails ? { ...s.userDetails, ...patch } : null,
    })),
}));
