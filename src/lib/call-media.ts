import type { AgoraRtcClient, RtcCall } from "@/lib/rtc/rtc-call";
import { setActiveRtcCall } from "@/lib/rtc/rtc-call";
import { acceptCall } from "@/lib/rtc/agora-api";
import { CallingState } from "@/lib/rtc";
import { RtcConnectionState } from "@/lib/rtc/types";
import {
  configureCallDefaults,
  isCallJoinInProgressForId,
  normalizeCallLockId,
  withCallJoinLock,
} from "@/lib/stream-call-lifecycle";

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

function isCallLeft(call: RtcCall): boolean {
  return call.state.callingState === RtcConnectionState.LEFT;
}

async function ensureJoined(call: RtcCall, isVideoCall: boolean): Promise<void> {
  if (call.state.callingState === RtcConnectionState.JOINING) {
    await waitUntilJoined(call);
    return;
  }

  if (call.state.callingState !== RtcConnectionState.JOINED) {
    await call.join({ video: isVideoCall, create: false });
    await waitUntilJoined(call);
  }
}

async function waitUntilJoined(call: RtcCall): Promise<void> {
  if (call.state.callingState === RtcConnectionState.JOINED) return;
  if (call.state.callingState === RtcConnectionState.LEFT) {
    throw new Error("Call ended before join completed");
  }

  await new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(() => {
      unsub();
      reject(new Error("Call join timed out"));
    }, 30_000);

    const unsub = call.on("stateChanged", () => {
      if (call.state.callingState === RtcConnectionState.JOINED) {
        clearTimeout(timeout);
        unsub();
        resolve();
      }
      if (call.state.callingState === RtcConnectionState.LEFT) {
        clearTimeout(timeout);
        unsub();
        reject(new Error("Call ended before join completed"));
      }
    });
  });
}

async function enableCameraTrack(call: RtcCall): Promise<void> {
  try {
    await call.camera.enable();
  } catch {
    if (call.camera.state.status === "enabled") {
      await call.camera.disable();
    }
    await call.camera.enable();
  }
}

async function enableMicrophoneTrack(call: RtcCall): Promise<void> {
  if (call.microphone.state.status === "enabled") return;
  await call.microphone.enable();
}

async function publishTracks(call: RtcCall, isVideoCall: boolean): Promise<void> {
  if (isCallLeft(call)) return;

  if (!isVideoCall) {
    await call.camera.disable();
    await enableMicrophoneTrack(call);
    return;
  }

  await enableMicrophoneTrack(call);
  await enableCameraTrack(call);
}

export function prewarmIncomingCall(
  client: AgoraRtcClient,
  callId: string,
  isVideoCall?: boolean,
): void {
  void client;
  void callId;
  void isVideoCall;
  /* Agora: no prewarm needed */
}

export async function joinCallWithMedia(
  call: RtcCall,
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

    setActiveRtcCall(call);
    await acceptCall(call.id, call.currentUserId).catch(() => {});
  });
}

export async function joinLivestreamAsHost(
  call: RtcCall,
  options?: { rejoin?: boolean; variant?: "community" | "market" | "audio" },
): Promise<void> {
  const rejoin = Boolean(options?.rejoin);

  if (call.state.callingState === RtcConnectionState.LEFT && !rejoin) return;

  await withCallJoinLock(call.id, async () => {
    if (call.state.callingState === RtcConnectionState.LEFT && !rejoin) return;

    if (rejoin) {
      call.state.endedAt = null;
    }

    if (call.state.callingState !== RtcConnectionState.JOINED) {
      await call.join({
        video: true,
        create: !rejoin,
        role: "host",
      });
    }

    await call.microphone.enable();
    await call.camera.enable();

    if (call.state.backstage) {
      await call.goLive({ variant: options?.variant });
    }

    setActiveRtcCall(call);
  });
}

export function isCallJoinInProgress(callId: string): boolean {
  return isCallJoinInProgressForId(normalizeCallLockId(callId));
}

export { CallingState };
