"use client";

import type { ReactNode } from "react";
import { useStreamStatus } from "@/components/providers/stream-providers";

export function ChatLoadingPanel() {
  return (
    <div className="flex h-full flex-col gap-2 p-3">
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          className="h-14 animate-pulse rounded-xl bg-muted/60"
        />
      ))}
    </div>
  );
}

export function RequireChat({
  children,
  fallback,
}: {
  children: ReactNode;
  fallback?: ReactNode;
}) {
  const { chatReady } = useStreamStatus();
  if (!chatReady) {
    return fallback ?? <ChatLoadingPanel />;
  }
  return <>{children}</>;
}
