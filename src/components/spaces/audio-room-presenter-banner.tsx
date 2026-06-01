"use client";

import { useCall, useCallStateHooks } from "@/lib/rtc";

export function AudioRoomPresenterBanner() {
  const call = useCall();
  const { useRemoteParticipants } = useCallStateHooks();
  const remote = useRemoteParticipants();

  const presenter = remote.find((p) => p.hasVideo);
  if (!presenter || call?.screenShare.enabled) return null;

  const name = presenter.name || presenter.userId;

  return (
    <div className="mx-4 mb-2 rounded-xl bg-violet-600/30 px-4 py-2 text-center text-sm font-semibold text-white">
      {name} is presenting
    </div>
  );
}
