"use client";

import { use, useEffect } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  CallControls,
  StreamCall,
  SpeakerLayout,
  useStreamVideoClient,
} from "@stream-io/video-react-sdk";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function CallPage({
  params,
}: {
  params: Promise<{ callId: string }>;
}) {
  const { callId } = use(params);
  const searchParams = useSearchParams();
  const mode = searchParams.get("mode") === "audio" ? "audio" : "default";
  const client = useStreamVideoClient();

  useEffect(() => {
    if (!client || !callId) return;
    const call = client.call(mode === "audio" ? "audio" : "default", callId);
    void call.join();
    return () => {
      void call.leave();
    };
  }, [client, callId, mode]);

  if (!client) return null;
  const call = client.call(mode === "audio" ? "audio" : "default", callId);

  return (
    <div className="flex h-screen flex-col bg-black">
      <div className="flex items-center gap-2 p-4">
        <Link href="/messages">
          <Button variant="ghost" size="icon" className="text-white">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <span className="font-bold text-white">Call</span>
      </div>
      <StreamCall call={call}>
        <div className="flex flex-1 flex-col">
          <SpeakerLayout />
          <div className="p-4">
            <CallControls />
          </div>
        </div>
      </StreamCall>
    </div>
  );
}
