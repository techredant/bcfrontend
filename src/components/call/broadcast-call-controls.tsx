"use client";

import { useState } from "react";
import { Loader2, Mic, MicOff, Phone, PhoneOff, Video, VideoOff } from "lucide-react";
import {
  CallingState,
  useCall,
  useCallStateHooks,
} from "@stream-io/video-react-sdk";
import { joinCallWithMedia } from "@/lib/call-media";
import { cn } from "@/lib/utils";

type ControlProps = {
  onDone?: () => void;
};

export function BroadcastIncomingCallControls({
  onDone,
  isVideoCall = true,
}: ControlProps & { isVideoCall?: boolean }) {
  const call = useCall();
  const { useCallCallingState } = useCallStateHooks();
  const callingState = useCallCallingState();
  const [busy, setBusy] = useState<"accept" | "reject" | null>(null);

  const reject = async () => {
    if (!call || callingState === CallingState.LEFT) return;
    setBusy("reject");
    try {
      await call.leave({ reject: true, reason: "decline" });
      onDone?.();
    } finally {
      setBusy(null);
    }
  };

  const accept = async () => {
    if (!call) return;
    setBusy("accept");
    try {
      await joinCallWithMedia(call, isVideoCall);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex items-center justify-center gap-10">
      <CircleButton
        label="Decline"
        className="bg-red-500 hover:bg-red-600"
        onPress={reject}
        loading={busy === "reject"}
      >
        <PhoneOff className="h-7 w-7 rotate-[135deg] text-white" />
      </CircleButton>
      <CircleButton
        label="Accept"
        className="bg-emerald-500 hover:bg-emerald-600"
        onPress={accept}
        loading={busy === "accept"}
      >
        {isVideoCall ? (
          <Video className="h-7 w-7 text-white" />
        ) : (
          <Phone className="h-7 w-7 text-white" />
        )}
      </CircleButton>
    </div>
  );
}

export function BroadcastOutgoingCallControls({ onDone }: ControlProps) {
  const call = useCall();
  const { useCallCallingState } = useCallStateHooks();
  const callingState = useCallCallingState();
  const [loading, setLoading] = useState(false);

  const hangUp = async () => {
    if (!call || callingState === CallingState.LEFT) return;
    setLoading(true);
    try {
      await call.leave({ reject: true, reason: "cancel" });
      onDone?.();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex justify-center">
      <CircleButton
        label="Cancel"
        className="bg-red-500 hover:bg-red-600"
        onPress={hangUp}
        loading={loading}
      >
        <PhoneOff className="h-7 w-7 rotate-[135deg] text-white" />
      </CircleButton>
    </div>
  );
}

export function BroadcastActiveCallControls({
  onHangup,
  showCamera = true,
}: {
  onHangup: () => void | Promise<void>;
  showCamera?: boolean;
}) {
  const call = useCall();
  const { useMicrophoneState, useCameraState } = useCallStateHooks();
  const { microphone, optimisticIsMute } = useMicrophoneState();
  const { camera, isEnabled: cameraEnabled } = useCameraState();

  return (
    <div className="flex items-center justify-center gap-8 pb-2">
      <SmallButton
        label={!optimisticIsMute ? "Mute" : "Unmute"}
        onPress={() => void microphone.toggle()}
      >
        {!optimisticIsMute ? (
          <Mic className="h-5 w-5" />
        ) : (
          <MicOff className="h-5 w-5" />
        )}
      </SmallButton>

      <CircleButton
        label="End"
        className="h-[72px] w-[72px] bg-red-500 hover:bg-red-600"
        onPress={() => void onHangup()}
      >
        <PhoneOff className="h-8 w-8 rotate-[135deg] text-white" />
      </CircleButton>

      {showCamera ? (
        <SmallButton
          label={cameraEnabled ? "Camera off" : "Camera on"}
          onPress={() => void camera.toggle()}
        >
          {cameraEnabled ? (
            <Video className="h-5 w-5" />
          ) : (
            <VideoOff className="h-5 w-5" />
          )}
        </SmallButton>
      ) : (
        <div className="w-12" />
      )}
    </div>
  );
}

function CircleButton({
  children,
  className,
  onPress,
  loading,
  label,
}: {
  children: React.ReactNode;
  className?: string;
  onPress: () => void;
  loading?: boolean;
  label: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={loading}
      onClick={onPress}
      className={cn(
        "flex h-[76px] w-[76px] items-center justify-center rounded-full shadow-lg transition-transform hover:scale-105 disabled:opacity-60",
        className,
      )}
    >
      {loading ? (
        <Loader2 className="h-7 w-7 animate-spin text-white" />
      ) : (
        children
      )}
    </button>
  );
}

function SmallButton({
  children,
  onPress,
  label,
}: {
  children: React.ReactNode;
  onPress: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onPress}
      className="flex h-12 w-12 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25"
    >
      {children}
    </button>
  );
}
