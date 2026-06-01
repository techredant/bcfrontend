"use client";

import { Hand, Mic, MicOff, MonitorUp } from "lucide-react";
import { useAudioRoomStageContext } from "@/hooks/use-audio-room-stage";
import { OwnCapability, useCall, useCallStateHooks } from "@/lib/rtc";
import { cn } from "@/lib/utils";

type Props = {
  isHost?: boolean;
};

export function AudioRoomControls({ isHost = false }: Props) {
  const call = useCall();
  const stage = useAudioRoomStageContext();
  const { useHasPermissions, useMicrophoneState, useScreenShareState } =
    useCallStateHooks();
  const { microphone, optimisticIsMute } = useMicrophoneState();
  const { screenShare, isEnabled: screenSharing } = useScreenShareState();
  const canMute = useHasPermissions(OwnCapability.MUTE_USERS);
  const canUpdate = useHasPermissions(OwnCapability.UPDATE_CALL_PERMISSIONS);
  const hasSpeak = useHasPermissions(OwnCapability.SEND_AUDIO);
  const canModerate = isHost || canMute || canUpdate;

  const raiseHand = async () => {
    if (!call || hasSpeak) return;
    await call.requestPermissions({ permissions: [OwnCapability.SEND_AUDIO] });
  };

  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      {canModerate ? (
        <>
          <CircleBtn
            label="Share screen"
            onClick={() => void screenShare.toggle()}
            active={screenSharing}
          >
            <MonitorUp className="h-5 w-5" />
          </CircleBtn>
          <CircleBtn
            label="Mute all"
            onClick={() => stage?.muteAllSpeakers()}
          >
            <MicOff className="h-5 w-5" />
          </CircleBtn>
        </>
      ) : null}

      {hasSpeak ? (
        <CircleBtn
          label={optimisticIsMute ? "Unmute" : "Mute"}
          onClick={() => void microphone.toggle()}
          active={!optimisticIsMute}
        >
          {optimisticIsMute ? (
            <MicOff className="h-5 w-5" />
          ) : (
            <Mic className="h-5 w-5" />
          )}
        </CircleBtn>
      ) : (
        <button
          type="button"
          onClick={() => void raiseHand()}
          className="inline-flex items-center gap-2 rounded-full bg-white/15 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/25"
        >
          <Hand className="h-4 w-4" />
          Raise hand
        </button>
      )}

      {!isHost && stage?.isSpeakerOnStage ? (
        <button
          type="button"
          onClick={() => void stage.exitStage()}
          className="inline-flex items-center gap-2 rounded-full bg-red-500/90 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-red-600"
        >
          Leave stage
        </button>
      ) : null}
    </div>
  );
}

function CircleBtn({
  children,
  label,
  onClick,
  active,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={cn(
        "flex h-12 w-12 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white transition-colors hover:bg-white/20",
        active && "border-cyan-400/60 bg-cyan-500/20",
      )}
    >
      {children}
    </button>
  );
}
