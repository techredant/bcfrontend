"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  CallingState,
  RtcSessionProvider,
  useCall,
  useCallStateHooks,
  useStreamVideoClient,
} from "@/lib/rtc";
import { ArrowLeft, Loader2, Mic2, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BroadcastActiveCallControls } from "@/components/call/broadcast-call-controls";

function AudioParticipants() {
  const { useLocalParticipant, useRemoteParticipants } = useCallStateHooks();
  const local = useLocalParticipant();
  const remote = useRemoteParticipants();
  const participants = [
    ...(local ? [local] : []),
    ...remote.filter((p) => p.userId !== local?.userId),
  ];

  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
      {participants.map((p) => (
        <div
          key={String(p.uid)}
          className="flex flex-col items-center gap-2 rounded-2xl border border-violet-500/20 bg-violet-500/10 p-4"
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-violet-500/30">
            <User className="h-8 w-8 text-violet-200" />
          </div>
          <p className="truncate text-sm font-semibold">{p.name || p.userId}</p>
          {p.hasAudio === false ? (
            <span className="text-xs text-muted-foreground">Muted</span>
          ) : null}
        </div>
      ))}
    </div>
  );
}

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
        <AudioParticipants />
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
  const [call, setCall] = useState<ReturnType<
    NonNullable<typeof client>["call"]
  > | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!client || !roomId) return;

    let cancelled = false;
    const streamCall = client.call("audio_room", roomId);

    void (async () => {
      try {
        if (isHost) {
          await streamCall.getOrCreate({
            data: { custom: { title: "Audio space", callMode: "audio" } },
          });
          await streamCall.join({ create: true, video: false, role: "host" });
          await streamCall.microphone.enable();
          await streamCall.goLive({ variant: "audio" });
        } else {
          await streamCall.join({ create: false, video: false, role: "audience" });
        }
        if (!cancelled) setCall(streamCall);
      } catch (err) {
        console.error("Space join failed:", err);
        if (!cancelled) setError("Could not join this audio space.");
      }
    })();

    return () => {
      cancelled = true;
      void (isHost ? streamCall.endCall() : streamCall.leave()).catch(() => {});
      setCall(null);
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

  if (!call) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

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
        <RtcSessionProvider call={call}>
          <SpaceCallUI onLeave={() => window.location.assign("/spaces")} />
        </RtcSessionProvider>
      </div>
    </div>
  );
}
