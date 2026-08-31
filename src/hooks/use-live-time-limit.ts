"use client";

import { useEffect, useMemo, useState } from "react";
import type { RtcCall } from "@/lib/rtc/rtc-call";

/** Warn this long before the server force-ends the session. */
export const LIVE_WARN_BEFORE_MS = 5 * 60 * 1000;

function readEndsAt(call?: RtcCall | null): number | null {
  const raw = call?.state?.custom?.endsAt;
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  if (typeof raw === "string") {
    const parsed = new Date(raw).getTime();
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

/**
 * Countdown to the server-side duration cap. The backend force-ends sessions
 * that run past it, so this only drives the warning UI.
 */
export function useLiveTimeLimit(call?: RtcCall | null) {
  const endsAt = readEndsAt(call);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!endsAt) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [endsAt]);

  return useMemo(() => {
    if (!endsAt) {
      return { endsAt: null, msRemaining: null, endingSoon: false };
    }
    const msRemaining = Math.max(0, endsAt - now);
    return {
      endsAt,
      msRemaining,
      endingSoon: msRemaining <= LIVE_WARN_BEFORE_MS,
    };
  }, [endsAt, now]);
}

/** "4:32" style countdown. */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}
