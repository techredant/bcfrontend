"use client";

import { useEffect, useState } from "react";
import { Clock } from "lucide-react";
import {
  formatProfileCountdown,
  isProfileUpdatePending,
  type ProfileUserFields,
} from "@/lib/profile-update";

type Props = {
  user: ProfileUserFields | null | undefined;
  isBusiness?: boolean;
  onExpired?: () => void;
};

export function ProfileUpdateCountdown({
  user,
  isBusiness = false,
  onExpired,
}: Props) {
  const [countdown, setCountdown] = useState<string | null>(() =>
    formatProfileCountdown(user),
  );

  useEffect(() => {
    if (!isProfileUpdatePending(user)) {
      setCountdown(null);
      return;
    }

    const tick = () => {
      const next = formatProfileCountdown(user);
      setCountdown(next);
      if (!next) onExpired?.();
    };

    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [user, onExpired]);

  if (!countdown) return null;

  return (
    <div className="mb-4 rounded-xl border border-primary/30 bg-primary/5 px-4 py-3 text-center">
      <div className="flex items-center justify-center gap-1.5 text-sm font-semibold">
        <Clock className="h-4 w-4 text-primary" />
        {isBusiness ? "Company name update scheduled" : "Profile update scheduled"}
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        {isBusiness
          ? "Your new company name will be visible in"
          : "Your new name and location will be visible in"}
      </p>
      <p className="mt-1 font-mono text-xl font-extrabold tabular-nums text-primary">
        {countdown}
      </p>
      <p className="mt-2 text-[11px] text-muted-foreground">
        Profile photos update immediately.
      </p>
    </div>
  );
}
