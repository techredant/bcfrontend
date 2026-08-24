"use client";

import { EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";

const BLUR_STATES = new Set([
  "warned",
  "limited",
  "under_review",
  "hidden",
]);

export function shouldBlurModerationMedia(state?: string | null): boolean {
  return BLUR_STATES.has(String(state || "").toLowerCase());
}

type ModerationMediaBlurOverlayProps = {
  notice?: string | null;
  className?: string;
  children: React.ReactNode;
};

/** Heavy media blur + centered warning. No reveal / Show control. */
export function ModerationMediaBlurOverlay({
  notice,
  className,
  children,
}: ModerationMediaBlurOverlayProps) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-xl",
        className,
      )}
      // Capture taps so blurred media cannot be opened.
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
      role="img"
      aria-label="Content warning: sensitive content"
    >
      <div
        className="pointer-events-none select-none blur-[56px] brightness-50 saturate-25 scale-[1.2] origin-center"
        aria-hidden
      >
        {children}
      </div>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/55 px-5 text-center">
        <EyeOff className="h-7 w-7 text-white" strokeWidth={1.75} />
        <p className="text-[15px] font-bold leading-snug text-white">
          Content warning: Sensitive content
        </p>
        <p className="max-w-[28rem] text-[13px] leading-snug text-white/90">
          {notice?.trim() ||
            "This post has been flagged for violating our Community Guidelines."}
        </p>
      </div>
    </div>
  );
}
