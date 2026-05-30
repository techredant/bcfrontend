import type { Call, StreamVideoClient } from "@stream-io/video-react-sdk";
import { CallingState } from "@stream-io/video-react-sdk";
import { combineLatest, filter, firstValueFrom, take } from "rxjs";
import {
  configureCallDefaults,
  isCallJoinInProgressForId,
  normalizeCallLockId,
  withCallJoinLock,
} from "@/lib/stream-call-lifecycle";

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function waitUntilJoined(call: Call): Promise<void> {
  if (call.state.callingState === CallingState.JOINED) return;
  if (call.state.callingState === CallingState.LEFT) {
    throw new Error("Call ended before join completed");
  }

  const state = await firstValueFrom(
    call.state.callingState$.pipe(
      filter(
        (next) =>
          next === CallingState.JOINED || next === CallingState.LEFT,
      ),
      take(1),
    ),
  );

  if (state === CallingState.LEFT) {
    throw new Error("Call ended before join completed");
  }
}

async function waitForLocalParticipant(call: Call): Promise<void> {
  if (call.state.localParticipant || isCallLeft(call)) return;

  const [, state] = await firstValueFrom(
    combineLatest([
      call.state.localParticipant$,
      call.state.callingState$,
    ]).pipe(
      filter(
        ([participant, next]) =>
          Boolean(participant) || next === CallingState.LEFT,
      ),
      take(1),
    ),
  );

  if (state === CallingState.LEFT) return;
}

export function prewarmIncomingCall(
  client: StreamVideoClient,
  callId: string,
  _isVideoCall?: boolean,
): void {
  try {
    const call = client.call("default", callId, { reuseInstance: true });
    configureCallDefaults(call);
    void call.get({ ring: false, video: false }).catch(() => {});
  } catch {
    /* ignore */
  }
}

function isCallLeft(call: Call): boolean {
  return call.state.callingState === CallingState.LEFT;
}

async function ensureJoined(call: Call, isVideoCall: boolean): Promise<void> {
  if (call.state.callingState === CallingState.JOINING) {
    await waitUntilJoined(call);
    return;
  }

  if (call.state.callingState !== CallingState.JOINED) {
    await call.join({ video: isVideoCall, maxJoinRetries: 3 });
    await waitUntilJoined(call);
  }
}

async function enableCameraTrack(call: Call): Promise<void> {
  try {
    await call.camera.enable();
  } catch {
    if (call.camera.state.status === "enabled") {
      await call.camera.disable();
    }
    await call.camera.enable();
  }
}

async function enableMicrophoneTrack(call: Call): Promise<void> {
  if (call.microphone.state.status === "enabled") return;
  await call.microphone.enable();
}

async function publishTracks(call: Call, isVideoCall: boolean): Promise<void> {
  if (isCallLeft(call)) return;

  await waitForLocalParticipant(call);

  if (!isVideoCall) {
    await call.camera.disable();
    await enableMicrophoneTrack(call);
    return;
  }

  await enableMicrophoneTrack(call);
  await enableCameraTrack(call);
}

export async function joinCallWithMedia(
  call: Call,
  isVideoCall: boolean,
): Promise<void> {
  if (isCallLeft(call)) {
    return;
  }

  configureCallDefaults(call);

  await withCallJoinLock(call.id, async () => {
    if (isCallLeft(call)) return;

    try {
      await ensureJoined(call, isVideoCall);
    } catch (err) {
      if (isCallLeft(call)) return;
      throw err;
    }

    try {
      await publishTracks(call, isVideoCall);
    } catch (firstErr) {
      console.warn("[Call] Publish failed, retrying…", firstErr);
      await sleep(250);
      await publishTracks(call, isVideoCall);
    }
  });
}

export function isCallJoinInProgress(callId: string): boolean {
  return isCallJoinInProgressForId(normalizeCallLockId(callId));
}
