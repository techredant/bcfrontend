import type { Call } from "@stream-io/video-react-sdk";

/**
 * Apply Stream-recommended defaults when a Call instance is created.
 * @see https://getstream.io/video/docs/react-native/ui-cookbook/network-disruption/
 */
export function configureCallDefaults(call: Call): void {
  call.setDisconnectionTimeout(0);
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
  const existing = joinLocks.get(key);
  if (existing) {
    await existing.catch(() => {});
    return;
  }

  const run = task();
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
