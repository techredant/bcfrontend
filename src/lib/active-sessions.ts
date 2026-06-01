import { isMarketLiveCall } from "@/lib/market-live";
import type { RtcCall } from "@/lib/rtc/rtc-call";

export type ActiveSession = {
  callId: string;
  hostClerkId?: string;
  hostName?: string;
  variant?: string;
  status?: "live" | "ended" | "scheduled" | string;
  roomTitle?: string;
  custom?: Record<string, unknown>;
};

function sessionAsRtcCall(session: ActiveSession): RtcCall {
  return {
    id: session.callId,
    state: {
      custom: session.custom ?? {},
      createdBy: { id: session.hostClerkId },
      backstage: false,
      endedAt: null,
    },
  } as unknown as RtcCall;
}

/** True when the session is actively broadcasting (not ended). */
export function isActiveSessionOnAir(session: ActiveSession): boolean {
  if (session.status === "ended") return false;
  if (session.status === "scheduled") return false;
  return session.status === "live" || session.status == null;
}

function hostIdFromSession(session: ActiveSession): string | undefined {
  const custom = session.custom;
  return (
    session.hostClerkId ||
    (typeof custom?.hostUserId === "string" ? custom.hostUserId : undefined)
  );
}

export type ActiveSessionMaps = {
  liveHostIds: Set<string>;
  callIdByLiveHostId: Map<string, string>;
  audioHostIds: Set<string>;
  callIdByAudioHostId: Map<string, string>;
  liveProductIds: Set<string>;
  liveSellerIds: Set<string>;
  callIdByProductId: Map<string, string>;
  callIdBySellerId: Map<string, string>;
  activeLiveCallIds: Set<string>;
  activeAudioCallIds: Set<string>;
};

export function buildActiveSessionMaps(
  sessions: ActiveSession[],
): ActiveSessionMaps {
  const liveHostIds = new Set<string>();
  const callIdByLiveHostId = new Map<string, string>();
  const audioHostIds = new Set<string>();
  const callIdByAudioHostId = new Map<string, string>();
  const liveProductIds = new Set<string>();
  const liveSellerIds = new Set<string>();
  const callIdByProductId = new Map<string, string>();
  const callIdBySellerId = new Map<string, string>();
  const activeLiveCallIds = new Set<string>();
  const activeAudioCallIds = new Set<string>();

  for (const session of sessions) {
    if (!isActiveSessionOnAir(session)) continue;

    const hostId = hostIdFromSession(session);
    const isAudio =
      session.variant === "audio" || session.callId.startsWith("audio_");

    if (isAudio) {
      activeAudioCallIds.add(session.callId);
      if (hostId) {
        const key = String(hostId);
        audioHostIds.add(key);
        if (!callIdByAudioHostId.has(key)) {
          callIdByAudioHostId.set(key, session.callId);
        }
      }
      continue;
    }

    activeLiveCallIds.add(session.callId);
    if (hostId) {
      const key = String(hostId);
      liveHostIds.add(key);
      if (!callIdByLiveHostId.has(key)) {
        callIdByLiveHostId.set(key, session.callId);
      }
    }

    if (!isMarketLiveCall(sessionAsRtcCall(session))) continue;

    const custom = session.custom ?? {};
    const productId =
      typeof custom.productId === "string" ? custom.productId : undefined;
    if (productId) {
      liveProductIds.add(productId);
      callIdByProductId.set(productId, session.callId);
    }
    if (hostId) {
      liveSellerIds.add(String(hostId));
      if (!callIdBySellerId.has(String(hostId))) {
        callIdBySellerId.set(String(hostId), session.callId);
      }
    }
  }

  return {
    liveHostIds,
    callIdByLiveHostId,
    audioHostIds,
    callIdByAudioHostId,
    liveProductIds,
    liveSellerIds,
    callIdByProductId,
    callIdBySellerId,
    activeLiveCallIds,
    activeAudioCallIds,
  };
}

export function audioRoomPath(callId: string): string {
  return `/spaces/${encodeURIComponent(callId)}`;
}
