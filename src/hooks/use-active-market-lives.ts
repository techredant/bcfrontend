"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Call } from "@stream-io/video-react-sdk";
import { useStreamVideoClient } from "@stream-io/video-react-sdk";
import { useAuth } from "@clerk/nextjs";
import {
  isMarketLiveCall,
  parseMarketCallId,
} from "@/lib/market-live";
import { isStreamCallOnAir } from "@/lib/stream-call-status";
import type { MarketplaceProduct } from "@/types/marketplace";

const POLL_MS = 25_000;
const MIN_FETCH_MS = 12_000;

function readCustom(call: Call): Record<string, unknown> | undefined {
  const fromState = call.state?.custom as Record<string, unknown> | undefined;
  if (fromState && Object.keys(fromState).length > 0) return fromState;
  const raw = call.state as { settings?: { custom?: Record<string, unknown> } };
  return raw?.settings?.custom;
}

function registerCall(
  call: Call,
  liveProductIds: Set<string>,
  liveSellerIds: Set<string>,
  callIdByProductId: Map<string, string>,
  callIdBySellerId: Map<string, string>,
) {
  if (!isStreamCallOnAir(call) || !isMarketLiveCall(call)) return;

  const custom = readCustom(call);
  const parsed = parseMarketCallId(call.id);

  const sellerId =
    (typeof custom?.hostUserId === "string" && custom.hostUserId) ||
    call.state?.createdBy?.id ||
    parsed.hostId;

  const productId =
    (typeof custom?.productId === "string" && custom.productId) ||
    parsed.productId;

  if (productId) {
    liveProductIds.add(String(productId));
    callIdByProductId.set(String(productId), call.id);
  }
  if (sellerId) {
    liveSellerIds.add(String(sellerId));
    if (!callIdBySellerId.has(String(sellerId))) {
      callIdBySellerId.set(String(sellerId), call.id);
    }
  }
}

async function buildLiveMaps(calls: Call[]) {
  const liveProductIds = new Set<string>();
  const liveSellerIds = new Set<string>();
  const callIdByProductId = new Map<string, string>();
  const callIdBySellerId = new Map<string, string>();

  const candidates = calls.filter(
    (c) => isMarketLiveCall(c) && isStreamCallOnAir(c),
  );

  await Promise.all(
    candidates.map(async (call) => {
      try {
        await call.get();
      } catch {
        /* cached state */
      }
      registerCall(
        call,
        liveProductIds,
        liveSellerIds,
        callIdByProductId,
        callIdBySellerId,
      );
    }),
  );

  return { liveProductIds, liveSellerIds, callIdByProductId, callIdBySellerId };
}

export function useActiveMarketLives(enabled = true) {
  const client = useStreamVideoClient();
  const { userId } = useAuth();
  const [liveProductIds, setLiveProductIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [liveSellerIds, setLiveSellerIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [callIdByProductId, setCallIdByProductId] = useState<
    Map<string, string>
  >(() => new Map());
  const [callIdBySellerId, setCallIdBySellerId] = useState<Map<string, string>>(
    () => new Map(),
  );
  const [liveRevision, setLiveRevision] = useState(0);

  const lastFetchRef = useRef(0);
  const inflightRef = useRef(false);

  const fetchLives = useCallback(
    async (force = false) => {
      if (!enabled || !client || !userId || inflightRef.current) return;

      const now = Date.now();
      if (!force && now - lastFetchRef.current < MIN_FETCH_MS) return;

      inflightRef.current = true;
      try {
        const res = await client.queryCalls({
          filter_conditions: { type: "livestream" },
          sort: [{ field: "created_at", direction: -1 }],
          limit: 40,
        });

        const maps = await buildLiveMaps(res.calls ?? []);
        setLiveProductIds(maps.liveProductIds);
        setLiveSellerIds(maps.liveSellerIds);
        setCallIdByProductId(maps.callIdByProductId);
        setCallIdBySellerId(maps.callIdBySellerId);
        setLiveRevision((n) => n + 1);
        lastFetchRef.current = Date.now();
      } catch {
        /* badges hidden */
      } finally {
        inflightRef.current = false;
      }
    },
    [client, enabled, userId],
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

  const refresh = useCallback(() => fetchLives(true), [fetchLives]);

  return { isProductLive, getLiveCallId, refresh, liveRevision };
}
