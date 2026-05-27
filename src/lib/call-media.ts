import type { Call } from "@stream-io/video-react-sdk";
import { CallingState } from "@stream-io/video-react-sdk";

async function waitUntilJoined(call: Call, timeoutMs = 15000): Promise<void> {
  const started = Date.now();

  while (call.state.callingState !== CallingState.JOINED) {
    if (Date.now() - started > timeoutMs) {
      throw new Error("Timed out waiting to join call");
    }
    if (call.state.callingState === CallingState.LEFT) {
      throw new Error("Call ended before join completed");
    }
    await new Promise((r) => setTimeout(r, 100));
  }
}

export async function joinCallWithMedia(
  call: Call,
  isVideoCall: boolean,
): Promise<void> {
  if (call.state.callingState !== CallingState.JOINED) {
    await call.join({ video: isVideoCall });
    await waitUntilJoined(call);
  }

  await new Promise((r) => setTimeout(r, 300));

  const publish = async () => {
    if (!isVideoCall) {
      await call.camera.disable();
    }
    await call.microphone.enable();
    if (isVideoCall) {
      await call.camera.enable();
    }
  };

  try {
    await publish();
  } catch (firstErr) {
    console.warn("[Call] Publish failed, retrying…", firstErr);
    await new Promise((r) => setTimeout(r, 600));
    await publish();
  }
}
