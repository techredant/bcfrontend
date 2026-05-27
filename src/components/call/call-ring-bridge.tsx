"use client";

import { useEffect, useRef } from "react";
import { useAuth } from "@clerk/nextjs";
import type { CallRingEvent } from "@stream-io/video-client";
import { useStreamVideoClient } from "@stream-io/video-react-sdk";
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

/** Global Stream `call.ring` handler — shows incoming-call overlay. */
export function CallRingBridge() {
  const videoClient = useStreamVideoClient();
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
    if (!videoClient) return;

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

    const unsubscribe = videoClient.on("call.ring", (event: CallRingEvent) => {
      const callId = event.call_cid?.split(":")[1];
      if (!callId) return;

      const myId = userIdRef.current;
      if (!myId) return;

      const custom = event.call?.custom as { triggeredBy?: string } | undefined;
      if (custom?.triggeredBy === myId || event.user?.id === myId) {
        return;
      }

      callDebug.log("ring", { callId, from: event.user?.id });

      presentIncoming({
        callId,
        callerName: event.user?.name || "Incoming call",
        callerImage: event.user?.image,
        callMode: callModeFromRingEvent(event),
      });
    });

    return () => {
      unsubscribe();
      registerIncomingCallDispatch(null);
    };
  }, [videoClient]);

  return null;
}
