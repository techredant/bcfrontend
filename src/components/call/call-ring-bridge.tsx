"use client";

import { useEffect, useRef } from "react";
import { useAuth } from "@/providers/auth-provider";
import { useAgoraRtc, useStreamVideoClient } from "@/lib/rtc/agora-rtc-context";
import type { CallRingPayload } from "@/lib/rtc/types";
import { useIncomingCall, type IncomingCallPayload } from "@/hooks/use-incoming-call";
import { callModeFromRingEvent } from "@/lib/call-mode";
import {
  isUserBusyInAnotherCall,
  rejectRingingCall,
} from "@/lib/call-busy";
import { registerCallVideoClient } from "@/lib/call-session-registry";
import { callDebug } from "@/lib/call-debug";
import { prewarmIncomingCall } from "@/lib/call-media";
import { registerIncomingCallDispatch } from "@/lib/incoming-call-dispatch";

/** Global Agora call-ring handler — shows incoming-call overlay. */
export function CallRingBridge() {
  const videoClient = useStreamVideoClient();
  const { socket } = useAgoraRtc();
  const { userId } = useAuth();
  const { showIncomingCall } = useIncomingCall();
  const showIncomingRef = useRef(showIncomingCall);
  showIncomingRef.current = showIncomingCall;
  const userIdRef = useRef(userId);
  userIdRef.current = userId;

  useEffect(() => {
    registerCallVideoClient(videoClient ?? null);
    return () => registerCallVideoClient(null);
  }, [videoClient]);

  useEffect(() => {
    if (!videoClient || !socket) return;

    const presentIncoming = (payload: IncomingCallPayload) => {
      if (isUserBusyInAnotherCall(videoClient, payload.callId)) {
        void rejectRingingCall(videoClient, payload.callId, "busy");
        return;
      }

      showIncomingRef.current(payload);

      if (payload.callMode !== "audio") {
        prewarmIncomingCall(videoClient, payload.callId, true);
      }
    };

    registerIncomingCallDispatch(presentIncoming);

    const onRing = (event: CallRingPayload) => {
      const callId = event.channelName;
      if (!callId) return;

      const myId = userIdRef.current;
      if (!myId || event.callerId === myId) {
        return;
      }

      callDebug.log("ring", { callId, from: event.callerId });

      presentIncoming({
        callId,
        callerName: event.callerName || "Incoming call",
        callerImage: event.callerImage ?? undefined,
        callMode: callModeFromRingEvent(event),
      });
    };

    socket.on("call:ring", onRing);

    return () => {
      socket.off("call:ring", onRing);
      registerIncomingCallDispatch(null);
    };
  }, [videoClient, socket]);

  return null;
}
