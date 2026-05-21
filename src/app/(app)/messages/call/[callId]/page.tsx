"use client";

import { use } from "react";
import { useSearchParams } from "next/navigation";
import { BroadcastCallScreen } from "@/components/call/broadcast-call-screen";

export default function CallPage({
  params,
}: {
  params: Promise<{ callId: string }>;
}) {
  const { callId } = use(params);
  const searchParams = useSearchParams();
  const isCaller = searchParams.get("caller") !== "false";
  const callMode =
    searchParams.get("mode") === "audio" ? "audio" : "video";

  return (
    <BroadcastCallScreen
      rawCallId={callId}
      isCaller={isCaller}
      callMode={callMode}
    />
  );
}
