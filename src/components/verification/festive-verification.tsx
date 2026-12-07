"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Gift } from "lucide-react";

const END = new Date(2027, 0, 1, 0, 0, 0, 0);

export function festiveVerificationActive(now = new Date()) {
  return now.getTime() < END.getTime();
}

function remainingParts(now: Date) {
  const seconds = Math.max(0, Math.floor((END.getTime() - now.getTime()) / 1000));
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  return { days, hours, minutes, secs };
}

export function FestiveVerificationRing({ onOpen }: { onOpen: () => void }) {
  if (!festiveVerificationActive()) return null;
  return (
    <button type="button" onClick={onOpen} className="flex w-16 shrink-0 flex-col items-center gap-1">
      <span className="relative flex h-14 w-14 items-center justify-center rounded-full bg-amber-400/20 ring-2 ring-amber-400">
        <span className="absolute inset-0 animate-ping rounded-full bg-amber-400/30" />
        <Gift className="relative h-6 w-6 text-amber-500" />
      </span>
      <span className="text-center text-[10px] font-semibold leading-tight">Get verified</span>
    </button>
  );
}

export function FestiveVerificationSheet({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (!open) return;
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, [open]);
  if (!open || !festiveVerificationActive(now)) return null;
  const left = remainingParts(now);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center">
      <button type="button" className="absolute inset-0" aria-label="Close" onClick={onClose} />
      <div className="relative w-full max-w-md rounded-t-3xl bg-card p-6 text-card-foreground sm:rounded-3xl">
        <h2 className="text-xl font-bold">Get verified this festive season</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Confirm your account before the campaign ends. This opens the usual verification flow and does not grant a badge by itself.
        </p>
        <p className="mt-4 text-2xl font-bold tabular-nums">
          {left.days}d {left.hours}h {left.minutes}m {left.secs}s
        </p>
        <Link
          href="/settings/verification"
          onClick={onClose}
          className="mt-5 inline-flex rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground"
        >
          Continue to verification
        </Link>
      </div>
    </div>
  );
}
