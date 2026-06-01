"use client";

import { MonitorOff } from "lucide-react";
import { useCall, useCallStateHooks } from "@/lib/rtc";

export function AudioRoomScreenShareBar() {
  const call = useCall();
  const { useScreenShareState } = useCallStateHooks();
  const { screenShare, isEnabled } = useScreenShareState();

  if (!call?.screenShare.enabled && !isEnabled) return null;

  return (
    <div className="mx-4 mb-2 flex items-center justify-between rounded-xl border border-cyan-400/30 bg-cyan-500/10 px-4 py-2">
      <span className="text-sm font-semibold text-white">You are presenting</span>
      <button
        type="button"
        onClick={() => void screenShare.disable()}
        className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/25"
      >
        <MonitorOff className="h-3.5 w-3.5" />
        Stop
      </button>
    </div>
  );
}
