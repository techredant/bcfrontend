export type LivestreamCreateMeta = {
  title?: string;
  category?: string;
  level?: string;
};

const META_KEY = (callId: string) => `livestream-meta:${callId}`;

export const LIVE_LEVEL_CATEGORY_LABELS: Record<string, string> = {
  home: "National",
  county: "County",
  constituency: "Constituency",
  ward: "Ward",
};

export function liveCategoryLabel(levelType?: string | null): string {
  const key = (levelType ?? "home").toLowerCase();
  return (
    LIVE_LEVEL_CATEGORY_LABELS[key] ??
    key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
  );
}

export function communityLiveCallId(
  hostClerkId: string,
  levelValue = "home",
): string {
  return `room_${levelValue}_${hostClerkId}_${Date.now()}`;
}

export function readLivestreamMeta(callId: string): LivestreamCreateMeta {
  if (typeof window === "undefined") return {};
  try {
    const raw = sessionStorage.getItem(META_KEY(callId));
    return raw ? (JSON.parse(raw) as LivestreamCreateMeta) : {};
  } catch {
    return {};
  }
}

export function writeLivestreamMeta(callId: string, meta: LivestreamCreateMeta) {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(META_KEY(callId), JSON.stringify(meta));
}
