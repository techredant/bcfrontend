"use client";

import { apiPost } from "@/lib/api";

export async function sendPresenceHeartbeat(userId: string, token?: string | null) {
  await apiPost("/api/presence/heartbeat", { userId }, token);
}

export async function queryPresenceOnline(
  userIds: string[],
  token?: string | null,
) {
  if (userIds.length === 0) return [];
  const data = await apiPost<{ onlineUserIds?: string[] }>(
    "/api/presence/query",
    { userIds },
    token,
  );
  return Array.isArray(data?.onlineUserIds) ? data.onlineUserIds : [];
}
