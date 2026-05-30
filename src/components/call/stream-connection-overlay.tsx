"use client";

import { useCallback, useState } from "react";
import { Loader2 } from "lucide-react";
import {
  CallingState,
  useCall,
  useCallStateHooks,
} from "@stream-io/video-react-sdk";
import { Button } from "@/components/ui/button";

const RECONNECT_STATES = new Set<CallingState>([
  CallingState.RECONNECTING,
  CallingState.RECONNECTING_FAILED,
  CallingState.OFFLINE,
  CallingState.MIGRATING,
]);

/** SDK-driven reconnect UI — replaces manual online-event re-join. */
export function StreamConnectionOverlay() {
  const call = useCall();
  const { useCallCallingState } = useCallStateHooks();
  const callingState = useCallCallingState();
  const [retrying, setRetrying] = useState(false);

  const onRetry = useCallback(async () => {
    if (!call) return;
    setRetrying(true);
    try {
      await call.join();
    } catch (err) {
      console.warn("[Stream] manual reconnect failed:", err);
    } finally {
      setRetrying(false);
    }
  }, [call]);

  if (!RECONNECT_STATES.has(callingState)) {
    return null;
  }

  let message = "Connection issue";
  let showRetry = false;

  switch (callingState) {
    case CallingState.RECONNECTING:
    case CallingState.MIGRATING:
      message = "Reconnecting, please wait…";
      break;
    case CallingState.OFFLINE:
      message = "You are offline. Reconnecting when network returns…";
      break;
    case CallingState.RECONNECTING_FAILED:
      message = "Could not reconnect. Check your network and try again.";
      showRetry = true;
      break;
    default:
      break;
  }

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/55">
      <div className="max-w-xs rounded-xl bg-neutral-900/95 px-5 py-4 text-center text-white shadow-lg">
        {callingState !== CallingState.RECONNECTING_FAILED ? (
          <Loader2 className="mx-auto mb-3 h-8 w-8 animate-spin text-white/80" />
        ) : null}
        <p className="text-sm leading-relaxed">{message}</p>
        {showRetry ? (
          <Button
            type="button"
            className="mt-4"
            size="sm"
            disabled={retrying}
            onClick={() => void onRetry()}
          >
            {retrying ? "Retrying…" : "Try again"}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
