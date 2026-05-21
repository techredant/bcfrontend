"use client";

import { use } from "react";
import { useSearchParams } from "next/navigation";
import { LiveViewer } from "@/components/live/live-viewer";

export default function LiveCallPage({
  params,
}: {
  params: Promise<{ callId: string }>;
}) {
  const { callId } = use(params);
  const searchParams = useSearchParams();
  const isHost = searchParams.get("host") === "true";

  return <LiveViewer callId={callId} isHost={isHost} />;
}
