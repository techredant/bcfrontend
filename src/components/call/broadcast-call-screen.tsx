"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { useChatContext } from "stream-chat-react";
import {
  CallingState,
  SpeakerLayout,
  StreamCall,
  useCall,
  useCallStateHooks,
  useStreamVideoClient,
  type Call,
} from "@stream-io/video-react-sdk";
import { AlertCircle, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  BroadcastActiveCallControls,
  BroadcastIncomingCallControls,
  BroadcastOutgoingCallControls,
} from "@/components/call/broadcast-call-controls";
import { BroadcastRingingCall } from "@/components/call/broadcast-ringing-call";
import {
  buildCallMemberDisplayNames,
  getCallPeerInfo,
  messagingChannelCid,
  messagingChannelIdFromRoute,
  streamVideoCallId,
} from "@/lib/call-display";
import {
  buildOutgoingCallRequest,
  endStaleCallBeforeOutgoing,
  resolveCallMode,
  type CallMode,
} from "@/lib/call-mode";
import { joinCallWithMedia } from "@/lib/call-media";
import { upsertStreamUser } from "@/lib/stream";
import { useCallRingtone } from "@/hooks/use-call-ringtone";

type BroadcastCallScreenProps = {
  rawCallId: string;
  isCaller: boolean;
  callMode: CallMode;
};

export function BroadcastCallScreen({
  rawCallId,
  isCaller,
  callMode,
}: BroadcastCallScreenProps) {
  const channelId = messagingChannelIdFromRoute(rawCallId);
  const videoCallId = streamVideoCallId(channelId);
  const videoClient = useStreamVideoClient();
  const { client: chatClient } = useChatContext();
  const { userId } = useAuth();
  const router = useRouter();

  const [call, setCall] = useState<Call | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [remotePeer, setRemotePeer] = useState<{
    name: string;
    image?: string;
    isGroup?: boolean;
    subtitle?: string;
  }>({ name: "User" });

  useEffect(() => {
    if (!videoClient || !videoCallId || !chatClient?.userID || !userId) return;

    let cancelled = false;

    const startCall = async () => {
      setLoading(true);
      setError(null);

      try {
        const channel = chatClient.channel("messaging", channelId);
        await channel.watch();

        const myId = chatClient.userID!;
        const nameMap = buildCallMemberDisplayNames(channel, myId);
        const peer = getCallPeerInfo(channel, myId);

        if (!cancelled) {
          setRemotePeer({
            name: peer.name,
            image: peer.image,
            isGroup: peer.isGroup,
            subtitle: peer.subtitle,
          });
        }

        await Promise.all(
          Object.entries(nameMap).map(([uid, name]) =>
            uid === myId
              ? Promise.resolve()
              : upsertStreamUser({
                  userId: uid,
                  name,
                  image: channel.state.members[uid]?.user?.image,
                }).catch(() => {}),
          ),
        );

        if (isCaller) {
          await endStaleCallBeforeOutgoing(videoClient, videoCallId);
        }

        // Fresh instance for outgoing calls — avoids reusing a prior voice session.
        let streamCall = videoClient.call("default", videoCallId, {
          reuseInstance: !isCaller,
        });

        if (!isCaller && !streamCall.ringing) {
          await new Promise((r) => setTimeout(r, 400));
          streamCall = videoClient.call("default", videoCallId, {
            reuseInstance: true,
          });
        }

        const isVideoCall = callMode === "video";

        if (isCaller) {
          const memberIds = new Set<string>([myId]);
          Object.values(channel.state.members).forEach((m) => {
            if (m.user_id) memberIds.add(m.user_id);
          });

          await streamCall.getOrCreate(
            buildOutgoingCallRequest(
              isVideoCall,
              myId,
              Array.from(memberIds),
              messagingChannelCid(channelId),
            ),
          );
        } else {
          if (!streamCall.ringing) {
            await streamCall.get({ ring: true, video: callMode === "video" });
          }
        }

        if (!cancelled) setCall(streamCall);
      } catch (err) {
        console.error("Failed to start call:", err);
        if (!cancelled) {
          setError("Failed to start the call. Try again.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void startCall();

    return () => {
      cancelled = true;
    };
  }, [videoClient, videoCallId, channelId, isCaller, callMode, chatClient, userId]);

  if (!videoClient) {
    return (
      <CallShell>
        <div className="flex flex-1 items-center justify-center">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </div>
      </CallShell>
    );
  }

  if (loading) {
    return (
      <CallShell>
        <div className="flex flex-1 flex-col items-center justify-center gap-3 bg-[#0b0b0f] text-white">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-white/30 border-t-white" />
          <p className="text-sm text-white/70">Connecting call…</p>
        </div>
      </CallShell>
    );
  }

  if (error) {
    return (
      <CallShell>
        <div className="flex flex-1 flex-col items-center justify-center gap-4 bg-[#0b0b0f] px-6 text-white">
          <AlertCircle className="h-12 w-12 text-red-400" />
          <p className="text-center text-sm">{error}</p>
          <Button onClick={() => router.back()}>Go back</Button>
        </div>
      </CallShell>
    );
  }

  if (!call) {
    return (
      <CallShell>
        <div className="flex flex-1 items-center justify-center bg-[#0b0b0f] text-white">
          Call unavailable
        </div>
      </CallShell>
    );
  }

  return (
    <CallShell>
      <StreamCall call={call}>
        <CallUI
          isCaller={isCaller}
          urlCallMode={callMode}
          remotePeer={remotePeer}
          onExit={() => router.back()}
        />
      </StreamCall>
    </CallShell>
  );
}

function CallShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-screen flex-col bg-[#0b0b0f]">
      <div className="flex items-center gap-2 border-b border-white/10 px-3 py-3">
        <Link href="/messages">
          <Button
            variant="ghost"
            size="icon"
            className="text-white hover:bg-white/10"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <span className="font-semibold text-white">Call</span>
      </div>
      <div className="flex min-h-0 flex-1 flex-col">{children}</div>
    </div>
  );
}

function CallUI({
  isCaller,
  urlCallMode,
  remotePeer,
  onExit,
}: {
  isCaller: boolean;
  urlCallMode: CallMode;
  remotePeer: {
    name: string;
    image?: string;
    isGroup?: boolean;
    subtitle?: string;
  };
  onExit: () => void;
}) {
  const call = useCall();
  const { useCallCallingState } = useCallStateHooks();
  const callingState = useCallCallingState();

  const callMode = useMemo(
    () => resolveCallMode(call, { urlMode: urlCallMode, isCaller }),
    [call, urlCallMode, isCaller],
  );
  const isVideoCall = callMode === "video";

  const isRinging =
    [CallingState.RINGING, CallingState.JOINING, CallingState.IDLE].includes(
      callingState,
    ) ||
    Boolean(
      call?.ringing &&
        callingState !== CallingState.JOINED &&
        callingState !== CallingState.LEFT,
    );

  useCallRingtone(
    callingState !== CallingState.JOINED &&
      callingState !== CallingState.LEFT,
    !isCaller,
  );

  useEffect(() => {
    if (!call || !isCaller) return;

    const onAccepted = async (event: { user: { id?: string } }) => {
      if (event.user?.id === call.currentUserId) return;
      if (call.state.callingState === CallingState.JOINED) return;

      try {
        await joinCallWithMedia(call, isVideoCall);
      } catch (e) {
        console.error("Caller join on accept failed:", e);
      }
    };

    return call.on("call.accepted", onAccepted);
  }, [call, isCaller, isVideoCall]);

  useEffect(() => {
    if (!call || callingState !== CallingState.JOINED) return;

    void (async () => {
      try {
        const micOn = call.microphone.state.status === "enabled";
        const camOn = call.camera.state.status === "enabled";
        if (!micOn) await call.microphone.enable();
        if (isVideoCall) {
          if (!camOn) await call.camera.enable();
        } else if (camOn) {
          await call.camera.disable();
        }
      } catch (e) {
        console.warn("Post-join media sync failed:", e);
      }
    })();
  }, [call, callingState, isVideoCall]);

  useEffect(() => {
    if (callingState === CallingState.LEFT) {
      onExit();
    }
  }, [callingState, onExit]);

  if (isRinging) {
    return (
      <BroadcastRingingCall
        remoteName={remotePeer.name}
        remoteImage={remotePeer.image}
        isCaller={isCaller}
        isVideoCall={isVideoCall}
        controls={
          isCaller ? (
            <BroadcastOutgoingCallControls onDone={onExit} />
          ) : (
            <BroadcastIncomingCallControls
              isVideoCall={isVideoCall}
              onDone={onExit}
            />
          )
        }
      />
    );
  }

  const hangup = async () => {
    if (call?.isCreatedByMe) {
      await call.endCall();
    } else {
      await call?.leave();
    }
    onExit();
  };

  if (!isVideoCall) {
    return (
      <div className="flex min-h-0 flex-1 flex-col bg-[#0b0b0f]">
        <div className="flex flex-1 flex-col items-center justify-center gap-3 text-white">
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-emerald-500/20">
            <span className="text-3xl">📞</span>
          </div>
          <p className="text-lg font-bold">{remotePeer.name}</p>
          <p className="text-sm text-white/60">
            {remotePeer.isGroup
              ? remotePeer.subtitle || "Group voice call"
              : "Voice call"}
          </p>
        </div>
        <div className="border-t border-white/10 px-6 py-8">
          <BroadcastActiveCallControls showCamera={false} onHangup={hangup} />
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-black">
      <div className="relative min-h-0 flex-1 [&_.str-video__speaker-layout]:h-full">
        <SpeakerLayout />
      </div>
      <div className="border-t border-white/10 bg-[#0b0b0f] px-6 py-6">
        <p className="mb-4 text-center text-xs font-medium text-white/50">
          {remotePeer.isGroup ? "Group video" : "Video call"} · {remotePeer.name}
          {remotePeer.subtitle ? ` · ${remotePeer.subtitle}` : ""}
        </p>
        <BroadcastActiveCallControls showCamera onHangup={hangup} />
      </div>
    </div>
  );
}
