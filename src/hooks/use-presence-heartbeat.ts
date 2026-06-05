"use client";

import { useAuth } from "@/providers/auth-provider";
import { useEffect } from "react";
import { sendPresenceHeartbeat } from "@/lib/presence-api";

const HEARTBEAT_MS = 25_000;

/** REST heartbeat — works on Vercel (no Socket.IO required). */
export function usePresenceHeartbeat() {
  const { userId, getToken, isLoaded } = useAuth();

  useEffect(() => {
    if (!isLoaded || !userId) return;

    let interval: ReturnType<typeof setInterval> | null = null;

    const beat = async () => {
      if (document.visibilityState === "hidden") return;
      try {
        const token = await getToken();
        await sendPresenceHeartbeat(userId, token);
      } catch {
        /* ignore */
      }
    };

    void beat();
    interval = setInterval(() => void beat(), HEARTBEAT_MS);

    const onVisibility = () => {
      if (document.visibilityState === "visible") void beat();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      if (interval) clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [isLoaded, userId, getToken]);
}
