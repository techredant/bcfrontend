"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { useChatContext } from "stream-chat-react";
import {
  CallingState,
  StreamCall,
  useCall,
  useCallStateHooks,
  useStreamVideoClient,
} from "@stream-io/video-react-sdk";
import { AlertCircle, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  BroadcastActiveCallControls,
  BroadcastIncomingCallControls,
  BroadcastOutgoingCallControls,
} from "@/components/call/broadcast-call-controls";
import { BroadcastRingingCall } from "@/components/call/broadcast-ringing-call";
import { BroadcastVideoCallLayout } from "@/components/call/broadcast-video-call-layout";
import { resolveCallMode, type CallMode } from "@/lib/call-mode";
import { useCallManager } from "@/hooks/use-call-manager";
import { useCallRingtone } from "@/hooks/use-call-ringtone";
import { useWebRTC } from "@/hooks/use-web-rtc";
import {
  mapCallingStateToStatus,
  statusLabel,
} from "@/lib/call-status";
import { streamChannelPath } from "@/lib/notification-routing";
import { useCallDuration } from "@/hooks/use-call-duration";

type BroadcastCallScreenProps = {
  rawCallId: string;
  isCaller: boolean;
  callMode: CallMode;
  acceptedFromOverlay?: boolean;
};

export function BroadcastCallScreen({
  rawCallId,
  isCaller,
  callMode,
  acceptedFromOverlay = false,
}: BroadcastCallScreenProps) {
  const videoClient = useStreamVideoClient();
  const { client: chatClient } = useChatContext();
  const { userId } = useAuth();
  const router = useRouter();

  const { call, loading, error, remotePeer, channelId } = useCallManager({
    videoClient,
    chatClient,
    rawCallId,
    isCaller,
    urlCallMode: callMode,
    userId,
    callAccepted: acceptedFromOverlay,
  });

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
    <CallShell immersive>
      <StreamCall call={call}>
        <CallUI
          isCaller={isCaller}
          urlCallMode={callMode}
          remotePeer={remotePeer}
          channelId={channelId}
        />
      </StreamCall>
    </CallShell>
  );
}

function CallShell({
  children,
  immersive = false,
}: {
  children: React.ReactNode;
  immersive?: boolean;
}) {
  if (immersive) {
    return (
      <div className="fixed inset-0 z-50 flex h-screen flex-col bg-[#0b0b0f]">
        {children}
      </div>
    );
  }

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
  channelId,
}: {
  isCaller: boolean;
  urlCallMode: CallMode;
  remotePeer: {
    name: string;
    image?: string;
    isGroup?: boolean;
    subtitle?: string;
  };
  channelId: string;
}) {
  const call = useCall();
  const router = useRouter();
  const { useCallCallingState } = useCallStateHooks();
  const callingState = useCallCallingState();
  const [calleeConnected, setCalleeConnected] = useState(!isCaller);

  const exitToChat = () => {
    if (channelId) {
      router.push(streamChannelPath(channelId));
      return;
    }
    router.back();
  };

  useEffect(() => {
    if (!call || !isCaller) return;

    const markConnected = (userId?: string) => {
      if (!userId || userId === call.currentUserId) return;
      setCalleeConnected(true);
    };

    const unsubAccepted = call.on("call.accepted", (event) => {
      markConnected(event.user?.id);
    });
    const unsubJoined = call.on("call.session_participant_joined", (event) => {
      markConnected(event.participant?.user?.id);
    });

    return () => {
      unsubAccepted();
      unsubJoined();
    };
  }, [call, isCaller]);

  const callMode = useMemo(
    () => resolveCallMode(call, { urlMode: urlCallMode, isCaller }),
    [call, urlCallMode, isCaller],
  );
  const isVideoCall = callMode === "video";
  const isJoined = callingState === CallingState.JOINED;
  const waitingForCallee = isCaller && !calleeConnected;
  const isCalleeConnecting =
    !isCaller && callingState === CallingState.JOINING;
  const callDuration = useCallDuration(isJoined);

  const isRinging = isCaller
    ? waitingForCallee ||
      [CallingState.RINGING, CallingState.JOINING, CallingState.IDLE].includes(
        callingState,
      ) ||
      Boolean(
        call?.ringing &&
          callingState !== CallingState.JOINED &&
          callingState !== CallingState.LEFT,
      )
    : !isJoined &&
      callingState !== CallingState.LEFT &&
      !isCalleeConnecting;

  const sessionStatus = mapCallingStateToStatus(callingState, {
    ringing: Boolean(call?.ringing),
    isCaller,
  });

  useCallRingtone(
    isCaller
      ? callingState !== CallingState.JOINED &&
          callingState !== CallingState.LEFT
      : isRinging,
    !isCaller,
  );

  const { permissionError } = useWebRTC(
    call,
    isVideoCall,
    (isJoined && !waitingForCallee) || isCalleeConnecting,
  );

  useEffect(() => {
    if (callingState === CallingState.LEFT) {
      exitToChat();
    }
  }, [callingState, channelId, router]);

  if (permissionError && isJoined) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 bg-[#0b0b0f] px-6 text-white">
        <AlertCircle className="h-12 w-12 text-red-400" />
        <p className="text-center text-sm">{permissionError}</p>
        <Button onClick={exitToChat}>Go back</Button>
      </div>
    );
  }

  if (isRinging) {
    return (
      <BroadcastRingingCall
        remoteName={remotePeer.name}
        remoteImage={remotePeer.image}
        isCaller={isCaller}
        isVideoCall={isVideoCall}
        statusText={statusLabel(sessionStatus)}
        controls={
          isCaller ? (
            <BroadcastOutgoingCallControls onDone={exitToChat} />
          ) : (
            <BroadcastIncomingCallControls
              isVideoCall={isVideoCall}
              onDone={exitToChat}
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
    exitToChat();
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
            {isJoined
              ? callDuration
              : statusLabel(sessionStatus) ||
                (remotePeer.isGroup
                  ? remotePeer.subtitle || "Group voice call"
                  : "Voice call")}
          </p>
        </div>
        <div className="border-t border-white/10 px-6 py-8">
          <BroadcastActiveCallControls showCamera={false} onHangup={hangup} />
        </div>
      </div>
    );
  }

  if (!isJoined) {
    return (
      <BroadcastRingingCall
        remoteName={remotePeer.name}
        remoteImage={remotePeer.image}
        isCaller={isCaller}
        isVideoCall={isVideoCall}
        statusText="Connecting video…"
        controls={<BroadcastActiveCallControls showCamera onHangup={hangup} />}
      />
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-black">
      <div className="relative min-h-0 flex-1">
        <BroadcastVideoCallLayout />
      </div>
      <div className="border-t border-white/10 bg-[#0b0b0f] px-6 py-6">
        <p className="mb-4 text-center text-xs font-medium text-white/50">
          {isJoined ? callDuration : statusLabel(sessionStatus) || "Connected"} ·{" "}
          {remotePeer.isGroup ? "Group video" : "Video call"} · {remotePeer.name}
          {remotePeer.subtitle ? ` · ${remotePeer.subtitle}` : ""}
        </p>
        <BroadcastActiveCallControls showCamera onHangup={hangup} />
      </div>
    </div>
  );
}
