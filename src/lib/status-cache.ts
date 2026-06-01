import type { StatusDocument } from "@/lib/status-user";
import { sortStatusesForViewer } from "@/lib/status-user";

const cache = new Map<string, StatusDocument[]>();

export function seedStatusCache(userId: string, statuses: StatusDocument[]) {
  if (!userId || statuses.length === 0) return;
  cache.set(userId, sortStatusesForViewer(statuses));
}

export function readStatusCache(userId: string): StatusDocument[] | undefined {
  const hit = cache.get(userId);
  return hit?.length ? hit : undefined;
}

export function writeStatusCache(userId: string, statuses: StatusDocument[]) {
  seedStatusCache(userId, statuses);
}
