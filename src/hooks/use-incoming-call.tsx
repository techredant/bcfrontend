"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { Phone, PhoneOff, User, Video } from "lucide-react";
import { useCallRingtone } from "@/hooks/use-call-ringtone";
import { playCallRingtone, stopCallRingtone } from "@/lib/call-ringtone-audio";
import { getCallVideoClient } from "@/lib/call-session-registry";
import { rejectRingingCall } from "@/lib/call-busy";
import { callDebug } from "@/lib/call-debug";
import { joinCallWithMedia, prewarmIncomingCall } from "@/lib/call-media";

export type IncomingCallPayload = {
  callId: string;
  callerName: string;
  callerImage?: string;
  callMode?: "audio" | "video";
};

type IncomingCallContextValue = {
  incomingCall: IncomingCallPayload | null;
  showIncomingCall: (payload: IncomingCallPayload) => void;
  dismissIncomingCall: () => void;
  acceptIncomingCall: (payload?: IncomingCallPayload) => Promise<void>;
  declineIncomingCall: (payload?: IncomingCallPayload) => Promise<void>;
};

const IncomingCallContext = createContext<IncomingCallContextValue | null>(
  null,
);

function IncomingCallModal({
  incomingCall,
  onAccept,
  onDecline,
}: {
  incomingCall: IncomingCallPayload;
  onAccept: () => void;
  onDecline: () => void;
}) {
  useCallRingtone(true, true);
  const isVideo = incomingCall.callMode !== "audio";

  return (
    <div className="fixed inset-0 z-[100] flex flex-col justify-between bg-[#0b0b0f] px-6 pb-12 pt-16 text-white">
      <div className="flex flex-1 flex-col items-center justify-center">
        {incomingCall.callerImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={incomingCall.callerImage}
            alt=""
            className="mb-6 h-36 w-36 rounded-full object-cover"
          />
        ) : (
          <div className="mb-6 flex h-36 w-36 items-center justify-center rounded-full bg-white/10">
            <User className="h-14 w-14 text-white/90" />
          </div>
        )}

        <h2 className="text-3xl font-bold">{incomingCall.callerName}</h2>
        <p className="mt-3 text-base text-white/70">
          {isVideo ? "Incoming video call" : "Incoming voice call"}
        </p>
      </div>

      <div className="flex items-end justify-center gap-14">
        <button
          type="button"
          aria-label="Decline"
          onClick={onDecline}
          className="flex flex-col items-center gap-2"
        >
          <span className="flex h-[72px] w-[72px] items-center justify-center rounded-full bg-red-500 shadow-lg">
            <PhoneOff className="h-7 w-7 rotate-135 text-white" />
          </span>
          <span className="text-sm font-medium text-white/80">Decline</span>
        </button>
        <button
          type="button"
          aria-label="Accept"
          onClick={onAccept}
          className="flex flex-col items-center gap-2"
        >
          <span className="flex h-[72px] w-[72px] items-center justify-center rounded-full bg-emerald-500 shadow-lg">
            {isVideo ? (
              <Video className="h-7 w-7 text-white" />
            ) : (
              <Phone className="h-7 w-7 text-white" />
            )}
          </span>
          <span className="text-sm font-medium text-white/80">Accept</span>
        </button>
      </div>
    </div>
  );
}

export function IncomingCallProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [incomingCall, setIncomingCall] = useState<IncomingCallPayload | null>(
    null,
  );

  const dismissIncomingCall = useCallback(() => {
    stopCallRingtone();
    setIncomingCall(null);
  }, []);

  const showIncomingCall = useCallback((payload: IncomingCallPayload) => {
    const client = getCallVideoClient();
    if (client) {
      prewarmIncomingCall(client, payload.callId, payload.callMode !== "audio");
    }
    setIncomingCall((current) => {
      if (current) return current;
      playCallRingtone(true);
      return payload;
    });
    callDebug.log("incoming-show", payload.callId);
  }, []);

  const acceptIncomingCall = useCallback(
    async (payload?: IncomingCallPayload) => {
      const call = payload ?? incomingCall;
      if (!call) return;

      const isVideo = call.callMode !== "audio";

      dismissIncomingCall();

      const client = getCallVideoClient();
      if (client) {
        const streamCall = client.call("default", call.callId, {
          reuseInstance: true,
        });
        void (async () => {
          try {
            if (!streamCall.ringing) {
              await streamCall.get({ ring: true, video: isVideo }).catch(() => {});
            }
            await joinCallWithMedia(streamCall, isVideo);
          } catch (err) {
            callDebug.warn("accept-incoming-join-failed", err);
          }
        })();
      }

      router.push(
        `/messages/call/${encodeURIComponent(call.callId)}?caller=false&mode=${call.callMode ?? "video"}&accepted=true`,
      );
    },
    [dismissIncomingCall, incomingCall, router],
  );

  const declineIncomingCall = useCallback(
    async (payload?: IncomingCallPayload) => {
      const call = payload ?? incomingCall;
      if (!call) return;

      dismissIncomingCall();
      const client = getCallVideoClient();
      if (client) {
        await rejectRingingCall(client, call.callId, "decline");
      }
      callDebug.log("decline-incoming", call.callId);
    },
    [dismissIncomingCall, incomingCall],
  );

  const value = useMemo(
    () => ({
      incomingCall,
      showIncomingCall,
      dismissIncomingCall,
      acceptIncomingCall,
      declineIncomingCall,
    }),
    [
      incomingCall,
      showIncomingCall,
      dismissIncomingCall,
      acceptIncomingCall,
      declineIncomingCall,
    ],
  );

  return (
    <IncomingCallContext.Provider value={value}>
      {children}
      {incomingCall ? (
        <IncomingCallModal
          incomingCall={incomingCall}
          onAccept={() => void acceptIncomingCall()}
          onDecline={() => void declineIncomingCall()}
        />
      ) : null}
    </IncomingCallContext.Provider>
  );
}

export function useIncomingCall() {
  const ctx = useContext(IncomingCallContext);
  if (!ctx) {
    throw new Error("useIncomingCall must be used inside IncomingCallProvider");
  }
  return ctx;
}
