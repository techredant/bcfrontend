"use client";

import { useCallback, useEffect, useState } from "react";
import type { Call } from "@stream-io/video-react-sdk";
import { CallingState } from "@stream-io/video-react-sdk";
import { callDebug } from "@/lib/call-debug";

export function useWebRTC(
  call: Call | null | undefined,
  isVideoCall: boolean,
  isActive: boolean,
) {
  const [permissionError, setPermissionError] = useState<string | null>(null);
  const [devicesReady, setDevicesReady] = useState(false);

  const requestPermissions = useCallback(async (): Promise<boolean> => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices) {
      setPermissionError("Media devices are not available in this browser.");
      return false;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: isVideoCall,
      });
      stream.getTracks().forEach((track) => track.stop());
      setPermissionError(null);
      setDevicesReady(true);
      callDebug.log("permissions-granted", { isVideoCall });
      return true;
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Camera or microphone permission denied";
      setPermissionError(message);
      callDebug.error("permissions-denied", err);
      return false;
    }
  }, [isVideoCall]);

  useEffect(() => {
    if (!call || !isActive) return;

    const unsubJoined = call.on("call.session_participant_joined", (e) => {
      callDebug.log("participant-joined", e.participant?.user?.id);
    });

    return () => {
      unsubJoined();
    };
  }, [call, isActive]);

  useEffect(() => {
    if (!call || !isActive || call.state.callingState !== CallingState.JOINED) {
      return;
    }

    void (async () => {
      const ok = await requestPermissions();
      if (!ok) return;

      try {
        if (!isVideoCall) {
          await call.camera.disable();
        }
        if (call.microphone.state.status !== "enabled") {
          await call.microphone.enable();
        }
        if (isVideoCall && call.camera.state.status !== "enabled") {
          await call.camera.enable();
        }
      } catch (err) {
        callDebug.warn("media-sync-failed", err);
      }
    })();
  }, [call, isActive, isVideoCall, requestPermissions]);

  return {
    permissionError,
    devicesReady,
    requestPermissions,
  };
}
