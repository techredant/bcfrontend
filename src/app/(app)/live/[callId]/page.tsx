"use client";

import { use } from "react";
import { LiveViewer } from "@/components/live/live-viewer";

export default function LiveCallPage({
  params,
}: {
  params: Promise<{ callId: string }>;
}) {
  const { callId } = use(params);
  return <LiveViewer callId={callId} />;
}
