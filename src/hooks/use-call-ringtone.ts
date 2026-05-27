"use client";

import { useEffect } from "react";
import {
  playCallRingtone,
  stopCallRingtone,
} from "@/lib/call-ringtone-audio";

export function useCallRingtone(enabled: boolean, isIncoming: boolean) {
  useEffect(() => {
    if (typeof window === "undefined" || !enabled) {
      stopCallRingtone();
      return;
    }

    playCallRingtone(isIncoming);

    return () => {
      stopCallRingtone();
    };
  }, [enabled, isIncoming]);
}
