"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  CallingState,
  LivestreamLayout,
  StreamCall,
  useCall,
  useCallStateHooks,
  useStreamVideoClient,
} from "@stream-io/video-react-sdk";
import { ArrowLeft, Loader2, Radio } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BroadcastActiveCallControls } from "@/components/call/broadcast-call-controls";

function LiveCallUI({ onLeave }: { onLeave: () => void }) {
  const call = useCall();
  const { useCallCallingState } = useCallStateHooks();
  const callingState = useCallCallingState();

  if (callingState === CallingState.LEFT) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 p-12 text-white">
        <Radio className="h-12 w-12 text-red-400" />
        <p className="text-lg font-semibold">Stream ended</p>
        <Link href="/live">
          <Button variant="secondary">Back to live</Button>
        </Link>
      </div>
    );
  }

  if (
    callingState === CallingState.JOINING ||
    callingState === CallingState.IDLE
  ) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 text-white">
        <Loader2 className="h-10 w-10 animate-spin text-white/80" />
        <p className="text-sm text-white/70">Joining live stream…</p>
      </div>
    );
  }

  const hangup = async () => {
    if (call?.isCreatedByMe) {
      await call.endCall();
    } else {
      await call?.leave();
    }
    onLeave();
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-black">
      <div className="relative min-h-0 flex-1">
        <LivestreamLayout />
      </div>
      <div className="border-t border-white/10 bg-[#0b0b0f] px-6 py-5">
        <BroadcastActiveCallControls showCamera onHangup={hangup} />
      </div>
    </div>
  );
}

export function LiveViewer({
  callId,
  isHost = false,
}: {
  callId: string;
  isHost?: boolean;
}) {
  const client = useStreamVideoClient();
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!client || !callId) return;

    let cancelled = false;
    const call = client.call("livestream", callId);

    void (async () => {
      try {
        if (isHost) {
          await call.getOrCreate();
          await call.camera.enable();
          await call.microphone.enable();
          await call.join({ create: true });
        } else {
          await call.join({ create: false });
        }
        if (!cancelled) setReady(true);
      } catch (err) {
        console.error("Live join failed:", err);
        if (!cancelled) setError("Could not join this live stream.");
      }
    })();

    return () => {
      cancelled = true;
      void (isHost ? call.endCall() : call.leave()).catch(() => {});
      setReady(false);
    };
  }, [client, callId, isHost]);

  if (!client) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 p-8">
        <p className="text-muted-foreground">{error}</p>
        <Link href="/live">
          <Button variant="outline">Back to live</Button>
        </Link>
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="flex h-full items-center justify-center bg-black text-white">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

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
      <div className="flex min-h-0 flex-1 flex-col">
        <StreamCall call={call}>
          <LiveCallUI onLeave={() => window.location.assign("/live")} />
        </StreamCall>
      </div>
    </div>
  );
}
