import type { RtcCall } from "@/lib/rtc/rtc-call";

export type StreamCallDisplayStatus = "live" | "ended" | "offline";

export function isStreamCallEnded(call: RtcCall): boolean {
  return call.state.endedAt != null;
}

export function isStreamCallActive(call: RtcCall): boolean {
  return !isStreamCallEnded(call);
}

export function isStreamCallOnAir(call: RtcCall): boolean {
  if (isStreamCallEnded(call)) return false;
  return call.state.backstage === false;
}

export function getStreamCallDisplayStatus(call: RtcCall): StreamCallDisplayStatus {
  if (isStreamCallEnded(call)) return "ended";
  if (isStreamCallOnAir(call)) return "live";
  return "offline";
}

export function getCallEndedAtMs(call: RtcCall): number | null {
  const endedAt = call.state.endedAt;
  if (endedAt != null) return endedAt;
  return null;
}

export function formatEndedAgo(call: RtcCall): string {
  const raw = call.state as {
    updatedAt?: number;
    createdAt?: number;
  };
  const endedMs =
    getCallEndedAtMs(call) ?? raw.updatedAt ?? raw.createdAt;

  if (endedMs == null) return "Ended";

  const diffMin = Math.floor((Date.now() - endedMs) / 60_000);
  if (diffMin < 1) return "Ended just now";
  if (diffMin < 60) return `Ended ${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `Ended ${diffHr}h ago`;
  return `Ended ${Math.floor(diffHr / 24)}d ago`;
}

export function callListTitle(call: RtcCall): string {
  const custom = call.state.custom as { title?: string } | undefined;
  return custom?.title?.trim() || "Untitled";
}

export function sortCallsForDisplay(calls: RtcCall[]): RtcCall[] {
  const rank = (c: RtcCall) => {
    const status = getStreamCallDisplayStatus(c);
    if (status === "live") return 0;
    if (status === "offline") return 1;
    return 2;
  };

  return [...calls].sort((a, b) => {
    const rankDiff = rank(a) - rank(b);
    if (rankDiff !== 0) return rankDiff;

    if (getStreamCallDisplayStatus(a) === "ended") {
      return (getCallEndedAtMs(b) ?? 0) - (getCallEndedAtMs(a) ?? 0);
    }

    const aRaw = a.state as { createdAt?: number };
    const bRaw = b.state as { createdAt?: number };
    return (bRaw.createdAt ?? 0) - (aRaw.createdAt ?? 0);
  });
}
