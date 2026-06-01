"use client";

import Link from "next/link";
import { ChevronDown, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StreamConnectionOverlay } from "@/components/call/stream-connection-overlay";
import { RtcRemoteAudio, RtcVideoView } from "@/components/call/rtc-video-view";
import { AudioRoomControls } from "@/components/spaces/audio-room-controls";
import { AudioRoomDescription } from "@/components/spaces/audio-room-description";
import { AudioRoomParticipants } from "@/components/spaces/audio-room-participants";
import { AudioRoomPresenterBanner } from "@/components/spaces/audio-room-presenter-banner";
import { AudioRoomRequestsPanel } from "@/components/spaces/audio-room-requests-panel";
import { AudioRoomScreenShareBar } from "@/components/spaces/audio-room-screen-share-bar";
import {
  AudioRoomStageProvider,
  useAudioRoomStage,
} from "@/hooks/use-audio-room-stage";
import {
  CallingState,
  useCall,
  useCallStateHooks,
} from "@/lib/rtc";
import { useMemo } from "react";

function AudioRoomRemoteAudio() {
  const call = useCall();
  const { useRemoteParticipants } = useCallStateHooks();
  const remoteParticipants = useRemoteParticipants();

  const audioTracks = useMemo(() => {
    if (!call) return [];
    return remoteParticipants
      .map((p) => call.remoteUsers.get(p.uid)?.audio)
      .filter(Boolean)
      .map((audio) => ({ audio: audio! }));
  }, [call, remoteParticipants]);

  return <RtcRemoteAudio tracks={audioTracks} />;
}

function AudioRoomPresenterVideo() {
  const call = useCall();
  const { useRemoteParticipants } = useCallStateHooks();
  const remote = useRemoteParticipants();
  const presenter = remote.find((p) => p.hasVideo);
  const videoTrack =
    presenter && call ? call.remoteUsers.get(presenter.uid)?.video : undefined;

  if (!videoTrack) return null;

  return (
    <div className="mx-4 mb-3 aspect-video overflow-hidden rounded-xl border border-white/10 bg-black">
      <RtcVideoView track={videoTrack} className="h-full w-full" />
    </div>
  );
}

function AudioRoomInner({
  isHost,
  hostUserId,
  myUserId,
  myName,
  myImage,
  onLeave,
}: {
  isHost: boolean;
  hostUserId?: string;
  myUserId?: string;
  myName: string;
  myImage?: string | null;
  onLeave: () => void;
}) {
  const call = useCall();
  const { useCallCallingState } = useCallStateHooks();
  const callingState = useCallCallingState();
  const joined = callingState === CallingState.JOINED;

  const stage = useAudioRoomStage({
    call,
    isHost,
    hostUserId,
    myUserId,
    myName,
    myImage,
    joined,
  });

  if (callingState === CallingState.LEFT) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 p-12 text-white">
        <p className="text-lg font-semibold">Left the space</p>
        <Link href="/spaces">
          <Button variant="secondary">Back to spaces</Button>
        </Link>
      </div>
    );
  }

  if (
    callingState === CallingState.JOINING ||
    callingState === CallingState.IDLE
  ) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 text-white">
        <Loader2 className="h-10 w-10 animate-spin text-violet-300" />
        <p className="text-sm text-white/70">Joining audio space…</p>
      </div>
    );
  }

  return (
    <AudioRoomStageProvider value={stage}>
      <div className="flex min-h-0 flex-1 flex-col bg-gradient-to-b from-violet-950 via-[#1a1033] to-[#0b0b0f]">
        <AudioRoomRemoteAudio />
        <StreamConnectionOverlay />

        <div className="flex items-center justify-between px-4 pb-2 pt-3">
          <button
            type="button"
            onClick={onLeave}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
            aria-label="Leave room"
          >
            <ChevronDown className="h-6 w-6" />
          </button>
          <span className="text-xs font-semibold text-white/60">Audio room</span>
          <div className="w-10" />
        </div>

        <AudioRoomDescription />
        <AudioRoomRequestsPanel />
        <AudioRoomScreenShareBar />
        <AudioRoomPresenterBanner />
        <AudioRoomPresenterVideo />

        {!isHost && stage.pendingInvite ? (
          <div className="mx-4 mb-3 rounded-2xl border border-white/10 bg-black/40 p-3">
            <p className="mb-2 text-sm text-white">Host invited you to speak</p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => void stage.declineInvite()}
              >
                Decline
              </Button>
              <Button size="sm" onClick={() => void stage.acceptInvite()}>
                Accept
              </Button>
            </div>
          </div>
        ) : null}

        <AudioRoomParticipants isHost={isHost} />

        <div className="mt-auto space-y-3 border-t border-white/10 px-4 py-5">
          <AudioRoomControls isHost={isHost} />
          <button
            type="button"
            onClick={onLeave}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/10 py-3 text-sm font-bold text-white hover:bg-white/15"
          >
            Leave
          </button>
        </div>
      </div>
    </AudioRoomStageProvider>
  );
}

export function AudioRoomShell(props: {
  isHost: boolean;
  hostUserId?: string;
  myUserId?: string;
  myName: string;
  myImage?: string | null;
  onLeave: () => void;
}) {
  return <AudioRoomInner {...props} />;
}
