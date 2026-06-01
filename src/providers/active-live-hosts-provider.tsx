"use client";

import { createContext, useContext, useEffect } from "react";
import { useActiveMarketLives } from "@/hooks/use-active-market-lives";
import { presenceStore } from "@/lib/presence-store";
import type { MarketplaceProduct } from "@/types/marketplace";

type ActiveLiveHostsContextValue = {
  isUserLive: (userId?: string | null) => boolean;
  isUserInAudio: (userId?: string | null) => boolean;
  getUserLiveCallId: (userId?: string | null) => string | undefined;
  getUserAudioCallId: (userId?: string | null) => string | undefined;
  isProductLive: (
    product: Pick<MarketplaceProduct, "_id" | "userId"> & {
      seller?: { clerkId?: string } | null;
    },
  ) => boolean;
  getLiveCallId: (
    product: Pick<MarketplaceProduct, "_id" | "userId"> & {
      seller?: { clerkId?: string } | null;
    },
  ) => string | undefined;
  activeLiveCallIds: Set<string>;
  activeAudioCallIds: Set<string>;
  refresh: () => void;
};

const ActiveLiveHostsContext = createContext<ActiveLiveHostsContextValue | null>(
  null,
);

export function ActiveLiveHostsProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const {
    isUserLive,
    isUserInAudio,
    getUserLiveCallId,
    getUserAudioCallId,
    isProductLive,
    getLiveCallId,
    activeLiveCallIds,
    activeAudioCallIds,
    liveHostIds,
    audioHostIds,
    refresh,
  } = useActiveMarketLives(true);

  useEffect(() => {
    presenceStore.setLiveUsers(liveHostIds);
  }, [liveHostIds]);

  useEffect(() => {
    presenceStore.setAudioUsers(audioHostIds);
  }, [audioHostIds]);

  return (
    <ActiveLiveHostsContext.Provider
      value={{
        isUserLive,
        isUserInAudio,
        getUserLiveCallId,
        getUserAudioCallId,
        isProductLive,
        getLiveCallId,
        activeLiveCallIds,
        activeAudioCallIds,
        refresh,
      }}
    >
      {children}
    </ActiveLiveHostsContext.Provider>
  );
}

export function useActiveLiveHosts() {
  const ctx = useContext(ActiveLiveHostsContext);
  if (!ctx) {
    return {
      isUserLive: () => false,
      isUserInAudio: () => false,
      getUserLiveCallId: () => undefined,
      getUserAudioCallId: () => undefined,
      isProductLive: () => false,
      getLiveCallId: () => undefined,
      activeLiveCallIds: new Set<string>(),
      activeAudioCallIds: new Set<string>(),
      refresh: () => {},
    };
  }
  return ctx;
}
