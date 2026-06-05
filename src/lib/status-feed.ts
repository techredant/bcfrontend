import { apiGet } from "@/lib/api";
import {
  sortStatusesForViewer,
  type StatusDocument,
  type StatusViewRow,
} from "@/lib/status-user";
import { seedStatusCache } from "@/lib/status-cache";

let snapshot: StatusDocument[] = [];

export function getStatusSnapshot() {
  return snapshot;
}

export function applyStatusSnapshot(list: StatusDocument[]) {
  snapshot = list;
  const byUser = list.reduce<Record<string, StatusDocument[]>>((acc, row) => {
    const key = row.userId;
    if (!key) return acc;
    if (!acc[key]) acc[key] = [];
    acc[key].push(row);
    return acc;
  }, {});
  Object.entries(byUser).forEach(([id, rows]) =>
    seedStatusCache(id, sortStatusesForViewer(rows)),
  );
}

export async function fetchStatusFeed(
  token: string | null,
  viewerId?: string | null,
  userLimit?: number,
) {
  const params = new URLSearchParams();
  if (viewerId) params.set("viewerId", viewerId);
  if (userLimit) params.set("userLimit", String(userLimit));
  const qs = params.toString();
  const data = await apiGet<{ flat: StatusDocument[] }>(
    `/api/status/feed${qs ? `?${qs}` : ""}`,
    token,
  );
  const flat = Array.isArray(data?.flat) ? data.flat : [];
  applyStatusSnapshot(flat);
  return flat;
}

export function prependStatusFromSocket(status: StatusDocument) {
  if (!status?._id) return;
  if (snapshot.some((s) => String(s._id) === String(status._id))) return;
  snapshot = [status, ...snapshot];
  applyStatusSnapshot(snapshot);
}

export function patchStatusViewed(statusId: string, views: StatusViewRow[]) {
  snapshot = snapshot.map((s) =>
    String(s._id) === String(statusId) ? { ...s, views } : s,
  );
  applyStatusSnapshot(snapshot);
}
