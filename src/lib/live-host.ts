import { fetchActiveLives } from "@/lib/rtc/agora-api";
import type { RtcCall } from "@/lib/rtc/rtc-call";

/** True when the connected user created this livestream call. */
export function isCallCreator(
  call: RtcCall | null | undefined,
  userId?: string | null,
): boolean {
  if (!call || !userId) return false;
  const createdBy = call.state.createdBy?.id;
  const hostUserId = call.state.custom?.hostUserId as string | undefined;
  return createdBy === userId || hostUserId === userId;
}

/** Host returning to an in-progress live they created (mobile `isRejoin`). */
export function isLiveRejoin(
  call: RtcCall | null | undefined,
  hostClerkId?: string | null,
): boolean {
  if (!call || !hostClerkId) return false;
  return isCallCreator(call, hostClerkId) && call.state.endedAt == null;
}

/** Host if URL says so or the call creator matches the current user (mobile parity). */
export function resolveLiveHostRole(
  isHostProp: boolean,
  call: RtcCall | null | undefined,
  userId?: string | null,
): boolean {
  if (isHostProp) return true;
  return isCallCreator(call, userId);
}

export function applyLiveSessionToCall(
  call: RtcCall,
  session: Record<string, unknown>,
): void {
  const custom = {
    ...(typeof session.custom === "object" && session.custom
      ? (session.custom as Record<string, unknown>)
      : {}),
    title:
      typeof session.roomTitle === "string"
        ? session.roomTitle
        : typeof session.title === "string"
          ? session.title
          : undefined,
    level: typeof session.level === "string" ? session.level : undefined,
    hostUserId:
      typeof session.hostClerkId === "string" ? session.hostClerkId : undefined,
    streamKind:
      typeof session.variant === "string" ? session.variant : undefined,
  };
  call.state.custom = custom;
  call.state.backstage = false;
  call.state.endedAt = null;
  const hostId =
    typeof session.hostClerkId === "string" ? session.hostClerkId : undefined;
  call.state.createdBy = {
    id: hostId,
    name: typeof session.hostName === "string" ? session.hostName : undefined,
  };
  if (hostId && hostId === call.currentUserId) {
    call.isCreatedByMe = true;
  }
}

/** Link to a live call; adds `?host=true` when the current user is the broadcaster. */
export function liveCallHref(
  callId: string,
  call: RtcCall | null | undefined,
  userId?: string | null,
): string {
  const base = `/live/${encodeURIComponent(callId)}`;
  if (isCallCreator(call, userId)) return `${base}?host=true`;
  return base;
}

/** Load active live session metadata from the API (for host rejoin without ?host=true). */
export async function hydrateLiveCallFromActiveSession(
  call: RtcCall,
  callId: string,
  variant?: "community" | "market",
): Promise<boolean> {
  try {
    const apiVariant = variant === "market" ? "market" : undefined;
    const sessions = await fetchActiveLives(apiVariant);
    const match = sessions.find(
      (s) => String(s.callId ?? "") === callId,
    );
    if (!match) return false;
    applyLiveSessionToCall(call, match);
    return true;
  } catch {
    return false;
  }
}
