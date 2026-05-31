"use client";

import { useCallback, useState } from "react";
import { Loader2 } from "lucide-react";
import { CallingState, useCall, useCallStateHooks } from "@/lib/rtc";
import { Button } from "@/components/ui/button";

const RECONNECT_STATES = new Set<CallingState>([CallingState.RECONNECTING]);

/** Agora reconnect UI */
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
      console.warn("[RTC] manual reconnect failed:", err);
    } finally {
      setRetrying(false);
    }
  }, [call]);

  if (!RECONNECT_STATES.has(callingState as CallingState)) {
    return null;
  }

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/55">
      <div className="max-w-xs rounded-xl bg-neutral-900/95 px-5 py-4 text-center text-white shadow-lg">
        <Loader2 className="mx-auto mb-3 h-8 w-8 animate-spin text-white/80" />
        <p className="text-sm leading-relaxed">Reconnecting, please wait…</p>
        <Button
          type="button"
          className="mt-4"
          size="sm"
          disabled={retrying}
          onClick={() => void onRetry()}
        >
          {retrying ? "Retrying…" : "Try again"}
        </Button>
      </div>
    </div>
  );
}
