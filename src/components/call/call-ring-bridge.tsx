"use client";

import { useEffect, useRef } from "react";
import { useAuth } from "@/providers/auth-provider";
import { useAgoraRtc, useStreamVideoClient } from "@/lib/rtc/agora-rtc-context";
import type { CallRingPayload, CallRequestPayload } from "@/lib/rtc/types";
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
import { listCallRequests } from "@/lib/relationship-api";

/** Global Agora call-ring handler — shows incoming-call overlay. */
export function CallRingBridge() {
  const videoClient = useStreamVideoClient();
  const { socket } = useAgoraRtc();
  const { userId } = useAuth();
  const { showIncomingCall, dismissIncomingCall, incomingCall } = useIncomingCall();
  const showIncomingRef = useRef(showIncomingCall);
  showIncomingRef.current = showIncomingCall;
  const dismissIncomingRef = useRef(dismissIncomingCall);
  dismissIncomingRef.current = dismissIncomingCall;
  const incomingCallRef = useRef(incomingCall);
  incomingCallRef.current = incomingCall;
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
    const onRequest = (event: CallRequestPayload) => {
      const myId = userIdRef.current;
      if (!myId || event.callerId === myId) return;
      presentIncoming({
        callId: event.channelName || event.requestId,
        callerName: event.callerName || "Incoming call",
        callerImage: event.callerImage ?? undefined,
        callMode: event.type === "audio" ? "audio" : "video",
        requestId: event.requestId,
        isRequest: true,
      });
    };
    socket.on("call:request", onRequest);
    const onRequestCancelled = (event: { requestId?: string }) => {
      if (
        event?.requestId &&
        incomingCallRef.current?.requestId === event.requestId
      ) {
        dismissIncomingRef.current();
      }
    };
    socket.on("call:request-cancelled", onRequestCancelled);
    socket.on("call:request-declined", onRequestCancelled);

    let cancelled = false;
    const pollPending = async () => {
      const myId = userIdRef.current;
      if (!myId || cancelled) return;
      try {
        const data = await listCallRequests();
        const pending = (data.items || []).find((item) => {
          const recipient = String(item.recipientId || "");
          return recipient === myId && item.status === "pending";
        });
        if (!pending || cancelled) return;
        const requestId = String(pending.requestId || pending._id || "");
        if (!requestId) return;
        presentIncoming({
          callId: String(pending.channelName || requestId),
          callerName: String(pending.callerName || "Incoming call"),
          callerImage:
            typeof pending.callerImage === "string" ? pending.callerImage : undefined,
          callMode: pending.type === "audio" ? "audio" : "video",
          requestId,
          isRequest: true,
        });
      } catch {
        /* socket remains the primary path */
      }
    };
    const timer = window.setInterval(() => void pollPending(), 2500);
    void pollPending();

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      socket.off("call:ring", onRing);
      socket.off("call:request", onRequest);
      socket.off("call:request-cancelled", onRequestCancelled);
      socket.off("call:request-declined", onRequestCancelled);
      registerIncomingCallDispatch(null);
    };
  }, [videoClient, socket]);

  return null;
}
