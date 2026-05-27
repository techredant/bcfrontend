"use client";

import { useEffect } from "react";
import { registerCallAudioUnlockListeners } from "@/lib/call-ringtone-audio";

/** Unlocks browser audio on first user interaction so incoming rings can play. */
export function CallAudioUnlock() {
  useEffect(() => registerCallAudioUnlockListeners(), []);
  return null;
}
