import type { AgoraRtcClient, RtcCall } from "@/lib/rtc/rtc-call";
import { RtcConnectionState } from "@/lib/rtc/types";
import { endCallApi } from "@/lib/rtc/agora-api";
import type { CallRingPayload } from "@/lib/rtc/types";

export type CallMode = "video" | "audio";

type ResolveOptions = {
  urlMode: CallMode;
  isCaller: boolean;
};

export function resolveCallMode(
  call: RtcCall | null | undefined,
  { urlMode, isCaller }: ResolveOptions,
): CallMode {
  if (isCaller) {
    return urlMode;
  }

  const custom = call?.state?.custom as { callMode?: string } | undefined;
  if (custom?.callMode === "audio") return "audio";
  if (custom?.callMode === "video") return "video";

  const videoEnabled = call?.state?.settings?.video?.enabled;
  if (videoEnabled === false) return "audio";
  if (videoEnabled === true) return "video";

  return urlMode;
}

export function callModeFromRingEvent(event: CallRingPayload): CallMode {
  if (event.callMode === "audio") return "audio";
  if (event.callMode === "video") return "video";
  return "video";
}

export function buildOutgoingCallRequest(
  isVideoCall: boolean,
  myId: string,
  memberIds: string[],
  channelCid?: string,
) {
  const callMode: CallMode = isVideoCall ? "video" : "audio";
  return {
    ring: true as const,
    video: isVideoCall,
    data: {
      members: memberIds.map((user_id) => ({ user_id })),
      custom: { triggeredBy: myId, callMode },
      ...(channelCid ? { channel_cid: channelCid } : {}),
    },
  };
}

export async function endStaleCallBeforeOutgoing(
  videoClient: AgoraRtcClient,
  callId: string,
): Promise<void> {
  const probe = videoClient.state.calls.find((c) => c.id === callId);
  if (!probe) return;

  if (probe.state.callingState === RtcConnectionState.LEFT) return;

  try {
    await endCallApi(callId, probe.currentUserId).catch(() => {});
    if (probe.isCreatedByMe) {
      await probe.endCall();
    } else {
      await probe.leave({ reject: true, reason: "cancel" });
    }
  } catch {
    try {
      await probe.leave();
    } catch {
      /* ignore */
    }
  }
}
