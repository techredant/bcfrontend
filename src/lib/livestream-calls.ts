import type { Call } from "@stream-io/video-react-sdk";
import {
  getCallEndedAtMs,
  isStreamCallEnded,
} from "@/lib/stream-call-status";

/** Ended sessions are removed from lists after this window (matches mobile). */
export const ENDED_RETENTION_MS = 24 * 60 * 60 * 1000;

export function isEndedCallExpired(
  call: Call,
  maxAgeMs = ENDED_RETENTION_MS,
): boolean {
  if (!isStreamCallEnded(call)) return false;

  const endedMs =
    getCallEndedAtMs(call) ??
    call.state.updatedAt?.getTime() ??
    call.state.createdAt?.getTime();

  if (endedMs == null) return false;
  return Date.now() - endedMs >= maxAgeMs;
}

/** Hard-delete expired ended calls (creator only) and return the visible list. */
export async function purgeExpiredEndedCalls(
  calls: Call[],
  userId?: string,
): Promise<Call[]> {
  const visible = calls.filter((c) => !isEndedCallExpired(c));

  const toDelete = calls.filter(
    (c) =>
      isEndedCallExpired(c) &&
      userId &&
      c.state.createdBy?.id === userId,
  );

  if (toDelete.length > 0) {
    await Promise.allSettled(toDelete.map((c) => c.delete({ hard: true })));
  }

  return visible;
}
