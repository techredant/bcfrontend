"use client";

import {
  CallControls,
  CallingState,
  SpeakerLayout,
  StreamCall,
  useCall,
  useCallStateHooks,
} from "@stream-io/video-react-sdk";
import { useStreamVideoClient } from "@stream-io/video-react-sdk";
import { useEffect } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

function LiveCallUI() {
  const call = useCall();
  const { useCallCallingState } = useCallStateHooks();
  const callingState = useCallCallingState();

  if (callingState === CallingState.LEFT) {
    return (
      <div className="flex flex-col items-center justify-center p-12">
        <p className="text-lg font-semibold">Stream ended</p>
        <Link href="/live">
          <Button variant="secondary" className="mt-4">
            Back to live
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col bg-black">
      <div className="flex-1">
        <SpeakerLayout />
      </div>
      <div className="border-t border-white/10 p-4">
        <CallControls />
      </div>
    </div>
  );
}

export function LiveViewer({ callId }: { callId: string }) {
  const client = useStreamVideoClient();

  useEffect(() => {
    if (!client || !callId) return;
    const call = client.call("livestream", callId);
    void call.join();
    return () => {
      void call.leave();
    };
  }, [client, callId]);

  if (!client) return null;

  const call = client.call("livestream", callId);

  return (
    <div className="flex h-[calc(100vh-0px)] flex-col">
      <div className="flex items-center gap-2 border-b border-border px-4 py-3">
        <Link href="/live">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <h1 className="font-bold">Live stream</h1>
      </div>
      <div className="flex-1">
        <StreamCall call={call}>
          <LiveCallUI />
        </StreamCall>
      </div>
    </div>
  );
}
