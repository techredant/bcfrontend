"use client";

import {
  CallControls,
  StreamCall,
  SpeakerLayout,
  useStreamVideoClient,
} from "@stream-io/video-react-sdk";
import { useEffect } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

export function SpaceRoom({ roomId }: { roomId: string }) {
  const client = useStreamVideoClient();

  useEffect(() => {
    if (!client || !roomId) return;
    const call = client.call("audio_room", roomId);
    void call.join();
    return () => {
      void call.leave();
    };
  }, [client, roomId]);

  if (!client) return null;
  const call = client.call("audio_room", roomId);

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 border-b border-border px-4 py-3">
        <Link href="/spaces">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <h1 className="font-bold">Audio space</h1>
      </div>
      <div className="flex-1 bg-gradient-to-b from-violet-950/40 to-background p-8">
        <StreamCall call={call}>
          <div className="mx-auto max-w-lg">
            <SpeakerLayout />
            <div className="mt-8 flex justify-center">
              <CallControls />
            </div>
          </div>
        </StreamCall>
      </div>
    </div>
  );
}
