import type { RtcCall } from "@/lib/rtc/rtc-call";

export function configureCallDefaults(call: RtcCall): void {
  void call;
  /* Agora: no Stream disconnection timeout */
}

const joinLocks = new Map<string, Promise<void>>();

export function normalizeCallLockId(callId: string): string {
  return callId.includes(":") ? callId.split(":").pop()! : callId;
}

export async function withCallJoinLock(
  callId: string,
  task: () => Promise<void>,
): Promise<void> {
  const key = normalizeCallLockId(callId);
  const previous = joinLocks.get(key);

  const run = (async () => {
    if (previous) await previous.catch(() => {});
    await task();
  })();

  joinLocks.set(key, run);
  try {
    await run;
  } finally {
    if (joinLocks.get(key) === run) {
      joinLocks.delete(key);
    }
  }
}

export function isCallJoinInProgressForId(callId: string): boolean {
  return joinLocks.has(normalizeCallLockId(callId));
}
