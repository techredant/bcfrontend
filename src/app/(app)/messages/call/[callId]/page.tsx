"use client";

import { use } from "react";
import { useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { BroadcastCallScreen } from "@/components/call/broadcast-call-screen";
import { useStreamStatus } from "@/components/providers/stream-providers";

export default function CallPage({
  params,
}: {
  params: Promise<{ callId: string }>;
}) {
  const { callId } = use(params);
  const searchParams = useSearchParams();
  const isCaller = searchParams.get("caller") === "true";
  const callMode =
    searchParams.get("mode") === "audio" ? "audio" : "video";
  const acceptedFromOverlay = searchParams.get("accepted") === "true";
  const { chatReady, videoReady } = useStreamStatus();

  if (!chatReady || !videoReady) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">Preparing call…</p>
      </div>
    );
  }

  return (
    <BroadcastCallScreen
      rawCallId={callId}
      isCaller={isCaller}
      callMode={callMode}
      acceptedFromOverlay={acceptedFromOverlay}
    />
  );
}
