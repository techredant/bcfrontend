import { API_PUBLIC_URL } from "@/constants/api";
import { buildApiHeaders } from "@/lib/api-headers";

export type CallAvailability =
  | "available"
  | "connections_only"
  | "followers_can_request"
  | "calls_off";

export type RelationshipDto = {
  viewerId: string;
  targetId: string;
  following: boolean;
  followedBy: boolean;
  connected: boolean;
  blocked: boolean;
  blockedBy: boolean;
  isSelf?: boolean;
  followersCount: number;
  followingCount: number;
  connectionsCount: number;
  callAvailability: CallAvailability;
  canCallDirect: boolean;
  canRequestCall: boolean;
  whoCanCall?: string;
  allowCallRequests?: boolean;
};

export type CallSettings = {
  whoCanCall: "everyone" | "followers" | "connections" | "nobody";
  allowCallRequests: boolean;
};

export type GraphUser = {
  clerkId: string;
  firstName?: string;
  lastName?: string;
  nickName?: string;
  companyName?: string;
  image?: string;
  isVerified?: boolean;
};

async function request<T>(
  path: string,
  init: RequestInit = {},
  token?: string | null,
): Promise<T> {
  const res = await fetch(`${API_PUBLIC_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...buildApiHeaders(token),
      ...(init.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.message || data?.error || "Request failed") as Error & {
      code?: string;
      status?: number;
    };
    err.code = data?.code;
    err.status = res.status;
    throw err;
  }
  return data as T;
}

export function callAvailabilityLabel(value?: CallAvailability | string) {
  switch (value) {
    case "available":
      return "Available for calls";
    case "connections_only":
      return "Connections only";
    case "followers_can_request":
      return "Followers can request";
    default:
      return "Calls off";
  }
}

export function fetchRelationship(userId: string, token?: string | null) {
  return request<RelationshipDto>(
    `/api/users/${encodeURIComponent(userId)}/relationship`,
    {},
    token,
  );
}

export function fetchGraph(
  userId: string,
  kind: "followers" | "following" | "connections",
  token?: string | null,
  limit = 50,
) {
  const params = new URLSearchParams({ limit: String(limit) });
  return request<{ items: GraphUser[]; nextCursor: string | null; total: number }>(
    `/api/users/${encodeURIComponent(userId)}/${kind}?${params}`,
    {},
    token,
  );
}

export function followUser(targetId: string, token?: string | null) {
  return request(`/api/users/${encodeURIComponent(targetId)}/follow`, { method: "POST" }, token);
}

export function unfollowUser(targetId: string, token?: string | null) {
  return request(`/api/users/${encodeURIComponent(targetId)}/follow`, { method: "DELETE" }, token);
}

export function blockUser(targetId: string, token?: string | null) {
  return request(`/api/users/${encodeURIComponent(targetId)}/block`, { method: "POST" }, token);
}

export function unblockUser(targetId: string, token?: string | null) {
  return request(`/api/users/${encodeURIComponent(targetId)}/block`, { method: "DELETE" }, token);
}

export function fetchCallSettings(token?: string | null) {
  return request<CallSettings>("/api/users/me/call-settings", {}, token);
}

export function updateCallSettings(patch: Partial<CallSettings>, token?: string | null) {
  return request<CallSettings>(
    "/api/users/me/call-settings",
    { method: "PUT", body: JSON.stringify(patch) },
    token,
  );
}

export function createCallRequest(
  recipientId: string,
  type: "audio" | "video",
  token?: string | null,
) {
  return request<{ ok: boolean; request: Record<string, unknown> }>(
    "/api/call-requests",
    { method: "POST", body: JSON.stringify({ recipientId, type }) },
    token,
  );
}

export function listCallRequests(token?: string | null) {
  return request<{ items: Array<Record<string, unknown>> }>("/api/call-requests", {}, token);
}

export function acceptCallRequest(id: string, token?: string | null) {
  return request<{ ok: boolean; ring?: { channelName: string; callMode?: string } }>(
    `/api/call-requests/${encodeURIComponent(id)}/accept`,
    { method: "POST" },
    token,
  );
}

export function declineCallRequest(id: string, token?: string | null) {
  return request(
    `/api/call-requests/${encodeURIComponent(id)}/decline`,
    { method: "POST" },
    token,
  );
}

export function cancelCallRequest(id: string, token?: string | null) {
  return request(
    `/api/call-requests/${encodeURIComponent(id)}/cancel`,
    { method: "POST" },
    token,
  );
}

export function blockFromCallRequest(id: string, token?: string | null) {
  return request(
    `/api/call-requests/${encodeURIComponent(id)}/block`,
    { method: "POST" },
    token,
  );
}
