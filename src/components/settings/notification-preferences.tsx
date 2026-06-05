"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/providers/auth-provider";
import {
  fetchNotificationPreferences,
  updateNotificationPreferences,
} from "@/lib/notifications-api";
import {
  requestBrowserNotificationPermission,
} from "@/lib/browser-notifications";
import type { NotificationPreferences } from "@/types/notifications";
import { Button } from "@/components/ui/button";

const CATEGORIES: {
  label: string;
  key: keyof NotificationPreferences["enabled"];
}[] = [
  { label: "Social (likes, follows, mentions)", key: "social" },
  { label: "Messages", key: "messages" },
  { label: "Marketplace", key: "marketplace" },
  { label: "Livestreams", key: "livestreams" },
  { label: "Calls", key: "calls" },
  { label: "System alerts", key: "system" },
];

export function NotificationPreferencesPanel() {
  const { userId, getToken } = useAuth();
  const [localPrefs, setLocalPrefs] = useState<NotificationPreferences["enabled"]>({
    social: true,
    messages: true,
    marketplace: true,
    livestreams: true,
    system: true,
    calls: true,
  });
  const [browserGranted, setBrowserGranted] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      setBrowserGranted(Notification.permission === "granted");
    }
  }, []);

  useEffect(() => {
    if (!userId) return;
    void (async () => {
      const token = await getToken();
      if (!token) return;
      try {
        const prefs = await fetchNotificationPreferences(token, userId);
        if (prefs?.enabled) setLocalPrefs(prefs.enabled);
      } catch {
        /* ignore */
      }
    })();
  }, [userId, getToken]);

  const update = async (
    key: keyof NotificationPreferences["enabled"],
    value: boolean,
  ) => {
    const next = { ...localPrefs, [key]: value };
    setLocalPrefs(next);
    if (!userId) return;
    const token = await getToken();
    if (!token) return;
    await updateNotificationPreferences(token, userId, { enabled: next });
  };

  const enableBrowser = async () => {
    const ok = await requestBrowserNotificationPermission();
    setBrowserGranted(ok);
  };

  return (
    <div className="space-y-3">
      {!browserGranted ? (
        <div className="rounded-xl border border-primary/30 bg-primary/5 p-4">
          <p className="font-semibold">Desktop notifications</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Allow browser notifications so alerts appear when this tab is in the
            background.
          </p>
          <Button className="mt-3" size="sm" onClick={() => void enableBrowser()}>
            Enable notifications
          </Button>
        </div>
      ) : null}

      <Link
        href="/notifications"
        className="block rounded-xl border border-border bg-card p-4 transition-colors hover:bg-accent/40"
      >
        <p className="font-semibold">View activity inbox</p>
        <p className="mt-1 text-sm text-muted-foreground">
          See likes, follows, messages, and more
        </p>
      </Link>

      {CATEGORIES.map((item) => (
        <label
          key={item.key}
          className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-border bg-card p-4"
        >
          <span className="text-sm font-semibold">{item.label}</span>
          <input
            type="checkbox"
            checked={localPrefs[item.key]}
            onChange={(e) => void update(item.key, e.target.checked)}
            className="h-4 w-4 accent-primary"
          />
        </label>
      ))}
    </div>
  );
}
