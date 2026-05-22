import type { Call } from "@stream-io/video-react-sdk";

export type StreamCallDisplayStatus = "live" | "ended" | "offline";

/** Call has ended on Stream (call or session). */
export function isStreamCallEnded(call: Call): boolean {
  if (call.state.endedAt != null) return true;
  if (call.state.session?.ended_at) return true;
  return false;
}

/** Same as mobile `isStreamCallLive` — not ended (may still be backstage). */
export function isStreamCallActive(call: Call): boolean {
  return !isStreamCallEnded(call);
}

/** Currently broadcasting (not ended and past backstage). */
export function isStreamCallOnAir(call: Call): boolean {
  if (isStreamCallEnded(call)) return false;
  return call.state.backstage === false;
}

export function getStreamCallDisplayStatus(call: Call): StreamCallDisplayStatus {
  if (isStreamCallEnded(call)) return "ended";
  if (isStreamCallOnAir(call)) return "live";
  return "offline";
}

export function getCallEndedAtMs(call: Call): number | null {
  const endedAt = call.state.endedAt;
  if (endedAt) return endedAt.getTime();

  const sessionEnded = call.state.session?.ended_at;
  if (sessionEnded) return new Date(sessionEnded).getTime();

  return null;
}

export function formatEndedAgo(call: Call): string {
  const endedMs =
    getCallEndedAtMs(call) ??
    call.state.updatedAt?.getTime() ??
    call.state.createdAt?.getTime();

  if (endedMs == null) return "Ended";

  const diffMin = Math.floor((Date.now() - endedMs) / 60_000);
  if (diffMin < 1) return "Ended just now";
  if (diffMin < 60) return `Ended ${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `Ended ${diffHr}h ago`;
  return `Ended ${Math.floor(diffHr / 24)}d ago`;
}

export function callListTitle(call: Call): string {
  const custom = call.state.custom as { title?: string } | undefined;
  return custom?.title?.trim() || "Untitled";
}

/** Live on-air first, then offline, then ended (newest ended first). */
export function sortCallsForDisplay(calls: Call[]): Call[] {
  const rank = (c: Call) => {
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

    return (
      (b.state.createdAt?.getTime() ?? 0) - (a.state.createdAt?.getTime() ?? 0)
    );
  });
}
