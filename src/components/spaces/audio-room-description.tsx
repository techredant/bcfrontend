"use client";

import { useCallStateHooks } from "@/lib/rtc";

export function AudioRoomDescription() {
  const { useCallCustomData, useParticipants, useIsCallLive } = useCallStateHooks();
  const custom = useCallCustomData() as Record<string, unknown>;
  const participants = useParticipants();
  const isLive = useIsCallLive();

  const title = (custom.title as string | undefined) || "Audio room";
  const category = custom.category as string | undefined;

  return (
    <div className="px-5 pb-3 text-center">
      <div className="mb-2.5 flex items-center justify-center gap-2.5">
        <span
          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[10px] font-extrabold text-white ${
            isLive ? "bg-[#FE2C55]" : "bg-white/15"
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${isLive ? "bg-white" : "bg-white/50"}`}
          />
          {isLive ? "LIVE" : "OFFLINE"}
        </span>
        {category ? (
          <span className="text-[11px] font-bold text-cyan-400">{category}</span>
        ) : null}
      </div>
      <h2 className="text-xl font-extrabold text-white">{title}</h2>
      <p className="mt-1.5 text-sm text-white/60">
        {participants.length}{" "}
        {participants.length === 1 ? "listener" : "listeners"}
      </p>
    </div>
  );
}
