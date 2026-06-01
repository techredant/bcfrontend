import type { RtcCall } from "@/lib/rtc/rtc-call";
import {
  getCallEndedAtMs,
  isStreamCallEnded,
} from "@/lib/stream-call-status";

export const ENDED_RETENTION_MS = 24 * 60 * 60 * 1000;

export function isEndedCallExpired(
  call: RtcCall,
  maxAgeMs = ENDED_RETENTION_MS,
): boolean {
  if (!isStreamCallEnded(call)) return false;

  const raw = call.state as { updatedAt?: number; createdAt?: number };
  const endedMs =
    getCallEndedAtMs(call) ?? raw.updatedAt ?? raw.createdAt;

  if (endedMs == null) return false;
  return Date.now() - endedMs >= maxAgeMs;
}

export async function purgeExpiredEndedCalls(
  calls: RtcCall[],
  userId?: string,
): Promise<RtcCall[]> {
  void userId;
  return calls.filter((c) => !isEndedCallExpired(c));
}
