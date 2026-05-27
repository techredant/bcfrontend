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
import { CallingState } from "@stream-io/video-react-sdk";
import { cn } from "@/lib/utils";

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
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-6 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-3xl border border-white/10 bg-[#0b0b0f] p-8 text-center text-white shadow-2xl">
        {incomingCall.callerImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={incomingCall.callerImage}
            alt=""
            className="mx-auto mb-5 h-28 w-28 rounded-full object-cover"
          />
        ) : (
          <div className="mx-auto mb-5 flex h-28 w-28 items-center justify-center rounded-full bg-white/10">
            <User className="h-11 w-11 text-white/90" />
          </div>
        )}

        <h2 className="text-xl font-bold">{incomingCall.callerName}</h2>
        <p className="mt-2 text-sm text-white/70">
          {isVideo ? "Incoming video call…" : "Incoming call…"}
        </p>

        <div className="mt-10 flex items-center justify-center gap-12">
          <button
            type="button"
            aria-label="Decline"
            onClick={onDecline}
            className="flex h-[76px] w-[76px] items-center justify-center rounded-full bg-red-500 shadow-lg transition-transform hover:scale-105"
          >
            <PhoneOff className="h-7 w-7 rotate-[135deg] text-white" />
          </button>
          <button
            type="button"
            aria-label="Accept"
            onClick={onAccept}
            className={cn(
              "flex h-[76px] w-[76px] items-center justify-center rounded-full shadow-lg transition-transform hover:scale-105",
              isVideo ? "bg-emerald-500" : "bg-emerald-500",
            )}
          >
            {isVideo ? (
              <Video className="h-7 w-7 text-white" />
            ) : (
              <Phone className="h-7 w-7 text-white" />
            )}
          </button>
        </div>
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
    if (client && payload.callMode !== "audio") {
      prewarmIncomingCall(client, payload.callId, true);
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

      router.push(
        `/messages/call/${encodeURIComponent(call.callId)}?caller=false&mode=${call.callMode ?? "video"}`,
      );

      const client = getCallVideoClient();
      if (client) {
        const streamCall = client.call("default", call.callId, {
          reuseInstance: true,
        });
        void (async () => {
          try {
            if (
              !streamCall.ringing &&
              streamCall.state.callingState !== CallingState.JOINED
            ) {
              await streamCall
                .get({ ring: true, video: isVideo })
                .catch(() => {});
            }
            await joinCallWithMedia(streamCall, isVideo);
          } catch (err) {
            callDebug.warn("accept-incoming-join-failed", err);
          }
        })();
      }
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
