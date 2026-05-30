"use client";

import { useCallback, useEffect, useState } from "react";
import type { Call } from "@stream-io/video-react-sdk";
import { callDebug } from "@/lib/call-debug";

/** Web: permission probe only — joinCallWithMedia publishes tracks once. */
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
    void requestPermissions();
  }, [call, isActive, requestPermissions]);

  return {
    permissionError,
    devicesReady,
    requestPermissions,
  };
}
