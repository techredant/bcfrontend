"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useUser } from "@clerk/nextjs";
import {
  RtcSessionProvider,
  useStreamVideoClient,
} from "@/lib/rtc";
import { LIVE_EVENT } from "@/lib/livestream-session";
import { ArrowLeft, Mic2 } from "lucide-react";
import { FeedSessionSkeleton } from "@/components/feed/feed-session-skeleton";
import { Button } from "@/components/ui/button";
import { AudioRoomShell } from "@/components/spaces/audio-room-shell";
import { buildAudioRoomGetOrCreateRequest, readAudioRoomMeta } from "@/lib/audio-room-call";
import {
  configureCallDefaults,
  withCallJoinLock,
} from "@/lib/stream-call-lifecycle";
import { RtcConnectionState } from "@/lib/rtc/types";

export function SpaceRoom({
  roomId,
  isHost = false,
}: {
  roomId: string;
  isHost?: boolean;
}) {
  const router = useRouter();
  const client = useStreamVideoClient();
  const { user } = useUser();
  const [call, setCall] = useState<ReturnType<
    NonNullable<typeof client>["call"]
  > | null>(null);
  const [error, setError] = useState<string | null>(null);

  const myUserId = user?.id;
  const myName =
    user?.fullName?.trim() ||
    user?.firstName?.trim() ||
    user?.username ||
    "You";
  const myImage = user?.imageUrl ?? null;

  const createMeta = useMemo(() => readAudioRoomMeta(roomId), [roomId]);

  useEffect(() => {
    if (!client || !roomId) return;

    let cancelled = false;
    const streamCall = client.call("audio_room", roomId);
    configureCallDefaults(streamCall);

    void (async () => {
      try {
        await withCallJoinLock(roomId, async () => {
          if (cancelled) return;

          const custom = {
            title: createMeta.title || "Audio room",
            category: createMeta.category,
            level: createMeta.level || "home",
            callMode: "audio",
            hostUserId: isHost ? myUserId : undefined,
          };

          if (
            streamCall.state.callingState === RtcConnectionState.JOINED ||
            streamCall.state.callingState === RtcConnectionState.JOINING
          ) {
            if (!cancelled) setCall(streamCall);
            return;
          }

          if (isHost) {
            await streamCall.getOrCreate(
              buildAudioRoomGetOrCreateRequest({ custom }),
            );
            await streamCall.join({
              create: true,
              video: false,
              role: "host",
            });
            await streamCall.microphone.enable();
            await streamCall.goLive({
              variant: "audio",
              roomTitle: custom.title as string,
              level: custom.level as string,
              custom,
            });
            await streamCall.sendCustomEvent({
              type: LIVE_EVENT.GUEST_ON_STAGE,
              senderName: myName,
            });
          } else {
            await streamCall.join({
              create: false,
              video: false,
              role: "audience",
            });
          }

          if (!cancelled) setCall(streamCall);
        });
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
  }, [client, roomId, isHost, myUserId]);

  const hostUserId =
    (call?.state.custom?.hostUserId as string | undefined) ||
    call?.state.createdBy?.id ||
    (isHost ? myUserId : undefined);

  if (error) {
    return (
      <div className="flex min-h-[min(100vh,720px)] flex-col items-center justify-center gap-4 p-8">
        <Mic2 className="h-12 w-12 text-violet-400" />
        <p className="text-muted-foreground">{error}</p>
        <Link href="/spaces">
          <Button variant="outline">Back</Button>
        </Link>
      </div>
    );
  }

  if (!client || !call) {
    return <FeedSessionSkeleton variant="audio" title="Audio room" />;
  }

  const roomTitle =
    (call.state.custom?.title as string | undefined) || "Audio space";

  return (
    <div className="flex min-h-[min(100vh,800px)] flex-col">
      <div className="flex items-center gap-2 border-b border-border px-4 py-3 lg:hidden">
        <Link href="/spaces">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <h1 className="truncate font-bold">{roomTitle}</h1>
      </div>
      <div className="flex min-h-0 flex-1 flex-col">
        <RtcSessionProvider call={call}>
          <AudioRoomShell
            isHost={isHost}
            hostUserId={hostUserId}
            myUserId={myUserId}
            myName={myName}
            myImage={myImage}
            onLeave={() => router.push("/spaces")}
          />
        </RtcSessionProvider>
      </div>
    </div>
  );
}
