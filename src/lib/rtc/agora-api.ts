import { API_PUBLIC_URL } from "@/constants/api";
import { buildApiHeaders } from "@/lib/api-headers";
import type { CallRingPayload, RtcCallMode } from "./types";

const BASE = API_PUBLIC_URL;

export class AgoraApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function parseJson(res: Response) {
  try {
    return await res.json();
  } catch {
    return {};
  }
}

async function postJson<T>(path: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...buildApiHeaders(),
    },
    body: JSON.stringify(body),
  });
  const data = await parseJson(res);
  if (!res.ok || data?.ok === false) {
    throw new AgoraApiError(
      data?.error || data?.message || `Request failed: ${path}`,
      res.status,
      data?.code,
    );
  }
  return data as T;
}

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: buildApiHeaders(),
  });
  const data = await parseJson(res);
  if (!res.ok || data?.ok === false) {
    throw new AgoraApiError(
      data?.error || data?.message || `Request failed: ${path}`,
      res.status,
      data?.code,
    );
  }
  return data as T;
}

export async function fetchAgoraAppId(): Promise<string> {
  const envAppId = process.env.NEXT_PUBLIC_AGORA_APP_ID?.trim();
  if (envAppId) return envAppId;

  let res: Response;
  try {
    res = await fetch(`${BASE}/api/agora/app-id`);
  } catch {
    throw new Error(
      `Could not reach API at ${BASE}. Set NEXT_PUBLIC_API_URL or NEXT_PUBLIC_AGORA_APP_ID in web/.env`,
    );
  }
  const data = await res.json();
  if (!res.ok || !data?.appId) throw new Error(data?.error || "Agora app id unavailable");
  return data.appId as string;
}

export async function fetchAgoraToken(opts: {
  channelName: string;
  userId: string;
  role?: string;
  context?: string;
}) {
  return postJson<{
    token: string;
    appId: string;
    uid: number;
  }>("/api/agora/token", {
    channelName: opts.channelName,
    userId: opts.userId,
    role: opts.role || "publisher",
    context: opts.context || "call",
  });
}

export async function inviteCall(opts: {
  channelName: string;
  callerId: string;
  memberIds: string[];
  callMode: RtcCallMode;
  channelCid?: string;
  callerName?: string;
  callerImage?: string;
  callRequestId?: string;
}) {
  return postJson("/api/agora/calls/invite", opts);
}

export async function acceptCall(channelName: string, userId: string) {
  return postJson("/api/agora/calls/accept", { channelName, userId });
}

export async function declineCall(
  channelName: string,
  userId: string,
  reason: "decline" | "cancel" | "busy" = "decline",
) {
  return postJson("/api/agora/calls/decline", { channelName, userId, reason });
}

export async function endCallApi(channelName: string, userId?: string, reason = "hangup") {
  return postJson("/api/agora/calls/end", { channelName, userId, reason });
}

export async function fetchCallHistory() {
  return getJson<{
    ok: boolean;
    items: Array<Record<string, unknown>>;
    nextCursor: string | null;
  }>("/api/agora/calls/history");
}

export async function startLiveSession(body: Record<string, unknown>) {
  return postJson("/api/agora/live/start", body);
}

export async function endLiveSession(callId: string, hostClerkId?: string) {
  return postJson("/api/agora/live/end", { callId, hostClerkId });
}

export async function fetchActiveLives(variant?: string) {
  const qs = variant ? `?variant=${encodeURIComponent(variant)}` : "";
  const res = await fetch(`${BASE}/api/agora/live/active${qs}`, {
    headers: buildApiHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error || "Failed to fetch lives");
  return data.sessions as Array<Record<string, unknown>>;
}

export async function joinLiveViewer(callId: string, userId?: string, userName?: string) {
  return postJson("/api/agora/live/viewer/join", { callId, userId, userName });
}

export async function leaveLiveViewer(callId: string) {
  return postJson("/api/agora/live/viewer/leave", { callId });
}

export async function inviteLiveGuest(body: Record<string, unknown>) {
  return postJson("/api/agora/live/guest/invite", body);
}

export async function denyLiveGuest(body: Record<string, unknown>) {
  return postJson("/api/agora/live/guest/deny", body);
}

export async function emitLiveEvent(
  callId: string,
  type: string,
  payload: Record<string, unknown> = {},
) {
  return postJson("/api/agora/live/event", { callId, type, payload });
}

export type PolledLiveEvent = Record<string, unknown> & {
  type?: string;
  eventId?: string;
  createdAt?: number;
};

export async function fetchLiveEvents(
  callId: string,
  sinceMs: number,
  userId?: string,
): Promise<{
  ok: boolean;
  events: PolledLiveEvent[];
  cursor: number;
  serverTime: number;
}> {
  const params = new URLSearchParams();
  if (sinceMs > 0) params.set("since", String(sinceMs));
  if (userId) params.set("userId", userId);
  const qs = params.toString() ? `?${params.toString()}` : "";
  const res = await fetch(`${BASE}/api/agora/live/${encodeURIComponent(callId)}/events${qs}`, {
    headers: buildApiHeaders(),
  });
  const data = await res.json();
  if (!res.ok || data?.ok === false) {
    throw new Error(data?.error || "Failed to fetch live events");
  }
  return data as {
    ok: boolean;
    events: PolledLiveEvent[];
    cursor: number;
    serverTime: number;
  };
}

export type { CallRingPayload };
