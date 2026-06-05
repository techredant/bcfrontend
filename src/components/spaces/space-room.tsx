"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useUser } from "@/providers/auth-provider";
import {
  RtcSessionProvider,
  useStreamVideoClient,
} from "@/lib/rtc";
import { LIVE_EVENT } from "@/lib/livestream-session";
import { startLiveSession } from "@/lib/rtc/agora-api";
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
  const joinGenRef = useRef(0);

  const myUserId = user?.id;
  const myName =
    user?.fullName?.trim() ||
    user?.firstName?.trim() ||
    user?.username ||
    "You";
  const myImage = user?.imageUrl ?? null;

  const createMeta = useMemo(() => readAudioRoomMeta(roomId), [roomId]);

  const streamCall = useMemo(() => {
    if (!client || !roomId) return null;
    const instance = client.call("audio_room", roomId);
    configureCallDefaults(instance);
    return instance;
  }, [client, roomId]);

  const handleLeave = useCallback(async () => {
    if (!streamCall) {
      router.push("/spaces");
      return;
    }
    if (isHost) {
      await streamCall.endCall().catch(() => {});
    } else {
      await streamCall.leave().catch(() => {});
    }
    router.push("/spaces");
  }, [streamCall, isHost, router]);

  useEffect(() => {
    if (!streamCall || !roomId) return;

    const gen = ++joinGenRef.current;
    let cancelled = false;

    void (async () => {
      try {
        setError(null);
        await withCallJoinLock(roomId, async () => {
          if (cancelled || joinGenRef.current !== gen) return;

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
            await streamCall.goLive();
            await startLiveSession({
              callId: roomId,
              hostClerkId: myUserId,
              variant: "audio",
              roomTitle: custom.title as string,
              level: custom.level as string,
              custom,
            }).catch(() => {});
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
        });

        if (!cancelled && joinGenRef.current === gen) {
          setCall(streamCall);
        }
      } catch (err) {
        console.error("Space join failed:", err);
        if (!cancelled && joinGenRef.current === gen) {
          setError("Could not join this audio space.");
        }
      }
    })();

    return () => {
      cancelled = true;
      void streamCall.leave({ disconnectOnly: true }).catch(() => {});
      setCall(null);
    };
  }, [streamCall, roomId, isHost, myUserId, myName, createMeta]);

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
            onLeave={() => void handleLeave()}
          />
        </RtcSessionProvider>
      </div>
    </div>
  );
}
