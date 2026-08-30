"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/providers/auth-provider";
import {
  fetchCallSettings,
  updateCallSettings,
  type CallSettings,
} from "@/lib/relationship-api";

const OPTIONS: Array<{ value: CallSettings["whoCanCall"]; label: string }> = [
  { value: "everyone", label: "Everyone" },
  { value: "followers", label: "Followers" },
  { value: "connections", label: "Connections" },
  { value: "nobody", label: "Nobody" },
];

export function CallPrivacySettings() {
  const { getToken } = useAuth();
  const [settings, setSettings] = useState<CallSettings>({
    whoCanCall: "connections",
    allowCallRequests: true,
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void (async () => {
      const token = await getToken();
      const next = await fetchCallSettings(token).catch(() => null);
      if (next) setSettings(next);
    })();
  }, [getToken]);

  const persist = async (patch: Partial<CallSettings>) => {
    setSaving(true);
    const previous = settings;
    const optimistic = { ...settings, ...patch };
    setSettings(optimistic);
    try {
      const token = await getToken();
      const next = await updateCallSettings(patch, token);
      setSettings(next);
    } catch {
      setSettings(previous);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-base font-semibold">Who can call you?</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Choose who can start an audio or video call with you.
        </p>
      </div>
      <div className="space-y-2">
        {OPTIONS.map((option) => (
          <label
            key={option.value}
            className="flex cursor-pointer items-center gap-3 rounded-xl border border-border px-4 py-3"
          >
            <input
              type="radio"
              name="whoCanCall"
              className="accent-primary"
              checked={settings.whoCanCall === option.value}
              disabled={saving}
              onChange={() => void persist({ whoCanCall: option.value })}
            />
            <span className="font-medium">{option.label}</span>
          </label>
        ))}
      </div>
      <label className="flex items-center justify-between gap-3 rounded-xl border border-border px-4 py-3">
        <div>
          <p className="font-medium">Allow call requests</p>
          <p className="text-sm text-muted-foreground">
            People without direct permission can request a call.
          </p>
        </div>
        <input
          type="checkbox"
          className="h-5 w-5 accent-primary"
          checked={settings.allowCallRequests}
          disabled={saving}
          onChange={(e) => void persist({ allowCallRequests: e.target.checked })}
        />
      </label>
    </div>
  );
}
