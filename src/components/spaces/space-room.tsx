"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  CallingState,
  SpeakerLayout,
  StreamCall,
  useCall,
  useCallStateHooks,
  useStreamVideoClient,
} from "@stream-io/video-react-sdk";
import { ArrowLeft, Loader2, Mic2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BroadcastActiveCallControls } from "@/components/call/broadcast-call-controls";

function SpaceCallUI({ onLeave }: { onLeave: () => void }) {
  const call = useCall();
  const { useCallCallingState } = useCallStateHooks();
  const callingState = useCallCallingState();

  if (callingState === CallingState.LEFT) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 p-12">
        <p className="text-lg font-semibold">Left the space</p>
        <Link href="/spaces">
          <Button variant="secondary">Back to spaces</Button>
        </Link>
      </div>
    );
  }

  if (
    callingState === CallingState.JOINING ||
    callingState === CallingState.IDLE
  ) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3">
        <Loader2 className="h-10 w-10 animate-spin text-violet-400" />
        <p className="text-sm text-muted-foreground">Joining audio space…</p>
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
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="relative mx-auto w-full max-w-2xl flex-1 px-4 py-8">
        <SpeakerLayout participantsBarPosition="bottom" />
      </div>
      <div className="border-t border-border bg-background/80 px-6 py-6 backdrop-blur">
        <BroadcastActiveCallControls showCamera={false} onHangup={hangup} />
      </div>
    </div>
  );
}

export function SpaceRoom({
  roomId,
  isHost = false,
}: {
  roomId: string;
  isHost?: boolean;
}) {
  const client = useStreamVideoClient();
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!client || !roomId) return;

    let cancelled = false;
    const call = client.call("audio_room", roomId);

    void (async () => {
      try {
        if (isHost) {
          await call.getOrCreate();
          await call.microphone.enable();
          await call.join({ create: true });
        } else {
          await call.join({ create: false });
        }
        if (!cancelled) setReady(true);
      } catch (err) {
        console.error("Space join failed:", err);
        if (!cancelled) setError("Could not join this audio space.");
      }
    })();

    return () => {
      cancelled = true;
      void (isHost ? call.endCall() : call.leave()).catch(() => {});
      setReady(false);
    };
  }, [client, roomId, isHost]);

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
        <Mic2 className="h-12 w-12 text-violet-400" />
        <p className="text-muted-foreground">{error}</p>
        <Link href="/spaces">
          <Button variant="outline">Back to spaces</Button>
        </Link>
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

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
      <div className="flex min-h-0 flex-1 flex-col bg-gradient-to-b from-violet-950/30 to-background">
        <StreamCall call={call}>
          <SpaceCallUI onLeave={() => window.location.assign("/spaces")} />
        </StreamCall>
      </div>
    </div>
  );
}
