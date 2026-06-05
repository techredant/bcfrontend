"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/providers/auth-provider";
import {
  buildActiveSessionMaps,
  type ActiveSession,
} from "@/lib/active-sessions";
import { fetchActiveLives } from "@/lib/rtc/agora-api";
import type { MarketplaceProduct } from "@/types/marketplace";

const POLL_MS = 25_000;
const MIN_FETCH_MS = 12_000;

function parseSessions(raw: Array<Record<string, unknown>>): ActiveSession[] {
  return raw
    .map((s) => ({
      callId: String(s.callId ?? ""),
      hostClerkId:
        typeof s.hostClerkId === "string" ? s.hostClerkId : undefined,
      hostName: typeof s.hostName === "string" ? s.hostName : undefined,
      variant: typeof s.variant === "string" ? s.variant : undefined,
      status: typeof s.status === "string" ? s.status : undefined,
      roomTitle: typeof s.roomTitle === "string" ? s.roomTitle : undefined,
      custom:
        typeof s.custom === "object" && s.custom
          ? (s.custom as Record<string, unknown>)
          : undefined,
    }))
    .filter((s) => s.callId.length > 0);
}

export function useActiveMarketLives(enabled = true) {
  const { userId } = useAuth();
  const [liveProductIds, setLiveProductIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [liveSellerIds, setLiveSellerIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [liveHostIds, setLiveHostIds] = useState<Set<string>>(() => new Set());
  const [audioHostIds, setAudioHostIds] = useState<Set<string>>(() => new Set());
  const [callIdByHostId, setCallIdByHostId] = useState<Map<string, string>>(
    () => new Map(),
  );
  const [callIdByAudioHostId, setCallIdByAudioHostId] = useState<
    Map<string, string>
  >(() => new Map());
  const [callIdByProductId, setCallIdByProductId] = useState<
    Map<string, string>
  >(() => new Map());
  const [callIdBySellerId, setCallIdBySellerId] = useState<Map<string, string>>(
    () => new Map(),
  );
  const [activeLiveCallIds, setActiveLiveCallIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [activeAudioCallIds, setActiveAudioCallIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [liveRevision, setLiveRevision] = useState(0);

  const lastFetchRef = useRef(0);
  const inflightRef = useRef(false);

  const fetchLives = useCallback(
    async (force = false) => {
      if (!enabled || !userId || inflightRef.current) return;

      const now = Date.now();
      if (!force && now - lastFetchRef.current < MIN_FETCH_MS) return;

      inflightRef.current = true;
      try {
        const [communityRaw, marketRaw, audioRaw] = await Promise.all([
          fetchActiveLives("community").catch(() => []),
          fetchActiveLives("market").catch(() => []),
          fetchActiveLives("audio").catch(() => []),
        ]);

        const sessions = [
          ...parseSessions(communityRaw),
          ...parseSessions(marketRaw),
          ...parseSessions(audioRaw),
        ];

        const maps = buildActiveSessionMaps(sessions);
        setLiveHostIds(maps.liveHostIds);
        setAudioHostIds(maps.audioHostIds);
        setCallIdByHostId(maps.callIdByLiveHostId);
        setCallIdByAudioHostId(maps.callIdByAudioHostId);
        setLiveProductIds(maps.liveProductIds);
        setLiveSellerIds(maps.liveSellerIds);
        setCallIdByProductId(maps.callIdByProductId);
        setCallIdBySellerId(maps.callIdBySellerId);
        setActiveLiveCallIds(maps.activeLiveCallIds);
        setActiveAudioCallIds(maps.activeAudioCallIds);
        setLiveRevision((n) => n + 1);
        lastFetchRef.current = Date.now();
      } catch {
        /* badges hidden */
      } finally {
        inflightRef.current = false;
      }
    },
    [enabled, userId],
  );

  useEffect(() => {
    if (!enabled) return;
    void fetchLives(true);
    const timer = setInterval(() => void fetchLives(), POLL_MS);
    return () => clearInterval(timer);
  }, [enabled, fetchLives]);

  const isProductLive = useCallback(
    (product: Pick<MarketplaceProduct, "_id" | "userId"> & {
      seller?: { clerkId?: string } | null;
    }) => {
      const sellerId = product.seller?.clerkId ?? product.userId;
      return (
        liveProductIds.has(String(product._id)) ||
        liveSellerIds.has(String(product.userId)) ||
        liveSellerIds.has(String(sellerId))
      );
    },
    [liveProductIds, liveSellerIds],
  );

  const getLiveCallId = useCallback(
    (product: Pick<MarketplaceProduct, "_id" | "userId"> & {
      seller?: { clerkId?: string } | null;
    }) => {
      const sellerId = product.seller?.clerkId ?? product.userId;
      return (
        callIdByProductId.get(String(product._id)) ??
        callIdBySellerId.get(String(product.userId)) ??
        callIdBySellerId.get(String(sellerId))
      );
    },
    [callIdByProductId, callIdBySellerId],
  );

  const isUserLive = useCallback(
    (targetUserId?: string | null) => {
      if (!targetUserId) return false;
      return liveHostIds.has(String(targetUserId));
    },
    [liveHostIds],
  );

  const isUserInAudio = useCallback(
    (targetUserId?: string | null) => {
      if (!targetUserId) return false;
      return audioHostIds.has(String(targetUserId));
    },
    [audioHostIds],
  );

  const getUserLiveCallId = useCallback(
    (targetUserId?: string | null) => {
      if (!targetUserId) return undefined;
      return callIdByHostId.get(String(targetUserId));
    },
    [callIdByHostId],
  );

  const getUserAudioCallId = useCallback(
    (targetUserId?: string | null) => {
      if (!targetUserId) return undefined;
      return callIdByAudioHostId.get(String(targetUserId));
    },
    [callIdByAudioHostId],
  );

  const refresh = useCallback(() => fetchLives(true), [fetchLives]);

  return {
    isProductLive,
    getLiveCallId,
    isUserLive,
    isUserInAudio,
    getUserLiveCallId,
    getUserAudioCallId,
    liveHostIds,
    audioHostIds,
    activeLiveCallIds,
    activeAudioCallIds,
    refresh,
    liveRevision,
  };
}
