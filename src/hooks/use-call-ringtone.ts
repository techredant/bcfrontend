"use client";

import { useEffect } from "react";

const INCOMING_SRC = "/sounds/callings.mp3";
const OUTGOING_SRC = "/sounds/outgoing.mp3";

export function useCallRingtone(enabled: boolean, isIncoming: boolean) {
  useEffect(() => {
    if (typeof window === "undefined" || !enabled) return;

    const audio = new Audio(isIncoming ? INCOMING_SRC : OUTGOING_SRC);
    audio.loop = true;

    void audio.play().catch((err) => {
      console.warn("Failed to play call ringtone:", err);
    });

    return () => {
      try {
        audio.pause();
        audio.currentTime = 0;
      } catch {
        /* ignore */
      }
    };
  }, [enabled, isIncoming]);
}
