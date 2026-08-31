"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useUser } from "@/providers/auth-provider";
import {
  CallingState,
  RtcSessionProvider,
  useCall,
  useCallStateHooks,
  useStreamVideoClient,
} from "@/lib/rtc";
import { uidMatchesClerkId } from "@/lib/agora-uid";
import { ArrowLeft, Hand, Loader2, Mic, MicOff, Radio, XCircle } from "lucide-react";
import { FeedSessionSkeleton } from "@/components/feed/feed-session-skeleton";
import { Button } from "@/components/ui/button";
import { BroadcastActiveCallControls } from "@/components/call/broadcast-call-controls";
import { StreamConnectionOverlay } from "@/components/call/stream-connection-overlay";
import { RtcRemoteAudio, RtcVideoView } from "@/components/call/rtc-video-view";
import { LiveGuestStrip } from "@/components/live/live-guest-strip";
import { MarketLiveProductRail } from "@/components/market/market-live-product-rail";
import { useLiveStage } from "@/hooks/use-live-stage";
import {
  formatCountdown,
  useLiveTimeLimit,
} from "@/hooks/use-live-time-limit";
import {
  productFromLiveCustom,
  STREAM_KIND_MARKET,
  type MarketLiveProduct,
} from "@/lib/market-live";
import { notifyLiveStarted } from "@/lib/notify-live-started";
import { readLivestreamMeta } from "@/lib/livestream-call";
import { configureCallDefaults } from "@/lib/stream-call-lifecycle";
import { joinLivestreamAsHost } from "@/lib/call-media";
import {
  hydrateLiveCallFromActiveSession,
  isCallCreator,
  isLiveRejoin,
  resolveLiveHostRole,
} from "@/lib/live-host";
import {
  leaveLiveViewer,
  startLiveSession,
} from "@/lib/rtc/agora-api";
import { cn } from "@/lib/utils";

type Variant = "community" | "market";

function LivestreamAutoJoin({ isHost }: { isHost: boolean }) {
  const call = useCall();
  const { useIsCallLive, useCallCallingState } = useCallStateHooks();
  const isLive = useIsCallLive();
  const callingState = useCallCallingState();

  useEffect(() => {
    if (isHost || !call || !isLive) return;
    if (callingState !== CallingState.IDLE) return;
    void call.join({ create: false, role: "audience", video: false }).catch((err) => {
      console.warn("[Live] auto-join failed:", err);
    });
  }, [call, isHost, isLive, callingState]);

  return null;
}

function LiveVideoStage({
  isHost,
  hostUserId,
}: {
  isHost: boolean;
  hostUserId?: string;
}) {
  const call = useCall();
  const { useRemoteParticipants } = useCallStateHooks();
  const remoteParticipants = useRemoteParticipants();

  const hostParticipant = useMemo(() => {
    if (isHost) return call?.state.localParticipant;
    return (
      remoteParticipants.find(
        (p) =>
          hostUserId &&
          (p.userId === hostUserId || uidMatchesClerkId(p.uid, hostUserId)),
      ) ?? remoteParticipants[0]
    );
  }, [isHost, call?.state.localParticipant, remoteParticipants, hostUserId]);

  const uid = hostParticipant?.uid;
  const remoteEntry = uid != null ? call?.remoteUsers.get(uid) : undefined;
  const videoTrack = isHost
    ? call?.localVideoTrack
    : remoteEntry?.video ?? null;

  const audioTracks = useMemo(() => {
    if (!call) return [];
    return remoteParticipants
      .map((p) => call.remoteUsers.get(p.uid)?.audio)
      .filter(Boolean)
      .map((audio) => ({ audio: audio! }));
  }, [call, remoteParticipants]);

  return (
    <div className="relative h-full min-h-0 w-full bg-black">
      <RtcRemoteAudio tracks={audioTracks} />
      {videoTrack ? (
        <RtcVideoView track={videoTrack} mirror={isHost} className="h-full w-full" />
      ) : (
        <div className="flex h-full items-center justify-center text-white/60">
          Waiting for video…
        </div>
      )}
    </div>
  );
}

function LiveCallUI({
  onLeave,
  variant,
  marketProduct,
  isHost,
}: {
  onLeave: () => void;
  variant: Variant;
  marketProduct?: MarketLiveProduct | null;
  isHost: boolean;
}) {
  const call = useCall();
  const { user } = useUser();
  const {
    useCallCallingState,
    useIsCallLive,
    useCallEndedAt,
    useMicrophoneState,
  } = useCallStateHooks();
  const callingState = useCallCallingState();
  const isLive = useIsCallLive();
  const endedAt = useCallEndedAt();
  const { microphone, optimisticIsMute } = useMicrophoneState();
  const isMarket = variant === "market";
  const joined = callingState === CallingState.JOINED;

  const custom = call?.state?.custom as Record<string, unknown> | undefined;
  const fromCall = productFromLiveCustom(custom);
  const featuredProductId =
    marketProduct?.productId ?? fromCall?.productId ?? undefined;
  const hostUserId =
    (typeof custom?.hostUserId === "string" && custom.hostUserId) ||
    call?.state.createdBy?.id;

  const myUserId = user?.id;
  const myName =
    user?.fullName?.trim() ||
    user?.firstName?.trim() ||
    user?.username ||
    "You";
  const myImage = user?.imageUrl;

  const stage = useLiveStage({
    call,
    isHost,
    hostUserId,
    myUserId,
    myName,
    myImage,
    joined,
  });
  const timeLimit = useLiveTimeLimit(call);

  const hangup = async () => {
    if (isCallCreator(call, myUserId)) {
      await call?.endCall();
    } else {
      await call?.leave();
    }
    onLeave();
  };

  if (endedAt != null || stage.sessionEnded || callingState === CallingState.LEFT) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 p-12 text-white">
        <Radio className="h-12 w-12 text-red-400" />
        <p className="text-lg font-semibold">Stream ended</p>
        <Link href={isMarket ? "/market/live" : "/live"}>
          <Button variant="secondary">Back</Button>
        </Link>
      </div>
    );
  }

  if (!isHost && !isLive && callingState !== CallingState.JOINED) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 text-white">
        <Loader2 className="h-10 w-10 animate-spin text-white/80" />
        <p className="text-sm text-white/70">Waiting for host to go live…</p>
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

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-black">
      <div className="relative flex min-h-0 flex-1 flex-col">
        <StreamConnectionOverlay />
        {timeLimit.endingSoon && timeLimit.msRemaining != null ? (
          <div className="pointer-events-none absolute left-0 right-0 top-0 z-20 flex justify-center px-4 pt-3">
            <div className="rounded-full bg-amber-500/90 px-4 py-1.5 text-xs font-semibold text-black shadow-lg">
              {isHost
                ? `This session ends in ${formatCountdown(timeLimit.msRemaining)}`
                : `Ends in ${formatCountdown(timeLimit.msRemaining)}`}
            </div>
          </div>
        ) : null}
        <LiveVideoStage isHost={isHost} hostUserId={hostUserId} />
        <LiveGuestStrip
          guests={stage.miniParticipants}
          requests={stage.canModerate ? stage.speakRequests : []}
          activeSpeakerId={stage.activeSpeakerId}
          myUserId={myUserId}
          canModerate={stage.canModerate}
          mutedUserIds={stage.mutedGuestIds}
          mutingUserIds={stage.mutingIds}
          onInvite={(userId, userName) => void stage.inviteToSpeak(userId, userName)}
          onDecline={(userId, userName) =>
            void stage.denySpeakRequest(userId, userName)
          }
          onToggleMute={(userId, userName, muted) =>
            void stage.toggleGuestMute(userId, userName, muted)
          }
          onMuteAll={stage.canModerate ? stage.muteAllGuests : undefined}
          onRemoveGuest={(userId, userName) =>
            void stage.removeGuestFromStage(userId, userName)
          }
          selfMicMuted={
            stage.isGuestOnStage && !isHost ? Boolean(optimisticIsMute) : false
          }
          profileImages={stage.stageProfileImages}
        />
        {isMarket && hostUserId ? (
          <div className="pointer-events-none absolute bottom-0 left-0 right-0 z-10 px-4 pb-2">
            <div className="pointer-events-auto">
              <MarketLiveProductRail
                hostUserId={hostUserId}
                featuredProductId={featuredProductId}
              />
            </div>
          </div>
        ) : null}
      </div>

      {!isHost && stage.pendingGuestInvite ? (
        <div className="border-t border-white/10 bg-[#14141a] px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-white">
              Host invited you to join on stage
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => void stage.declineGuestInvite()}
              >
                Decline
              </Button>
              <Button size="sm" onClick={() => void stage.acceptGuestInvite()}>
                Accept
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      <div className="border-t border-white/10 bg-[#0b0b0f] px-6 py-5">
        {!isHost ? (
          <div className="flex flex-col gap-4">
            {!stage.isGuestOnStage ? (
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => void stage.requestToSpeak()}
                  className="inline-flex items-center gap-2 rounded-full bg-white/15 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/25"
                >
                  <Hand className="h-4 w-4" />
                  Request to speak
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => void stage.exitStage()}
                  className="inline-flex items-center gap-2 rounded-full bg-red-500/90 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-red-600"
                >
                  <XCircle className="h-4 w-4" />
                  Leave stage
                </button>
                <button
                  type="button"
                  aria-label={optimisticIsMute ? "Unmute mic" : "Mute mic"}
                  onClick={() => void microphone.toggle()}
                  className={cn(
                    "flex h-11 w-11 items-center justify-center rounded-full border border-white/30 bg-white/15 text-white transition-colors hover:bg-white/25",
                    optimisticIsMute && "border-red-400/70 bg-red-500/80",
                  )}
                >
                  {optimisticIsMute ? (
                    <MicOff className="h-5 w-5" />
                  ) : (
                    <Mic className="h-5 w-5" />
                  )}
                </button>
              </div>
            )}
            <BroadcastActiveCallControls
              showCamera={false}
              onHangup={hangup}
            />
          </div>
        ) : (
          <BroadcastActiveCallControls
            showCamera={isHost}
            onHangup={hangup}
          />
        )}
      </div>
    </div>
  );
}

export function LiveViewer({
  callId,
  isHost = false,
  variant = "community",
  marketProduct = null,
}: {
  callId: string;
  isHost?: boolean;
  variant?: Variant;
  marketProduct?: MarketLiveProduct | null;
}) {
  const router = useRouter();
  const client = useStreamVideoClient();
  const { user } = useUser();
  const [call, setCall] = useState<ReturnType<
    NonNullable<typeof client>["call"]
  > | null>(null);
  const [error, setError] = useState<string | null>(null);
  const notifySentRef = useRef(false);
  const isMarket = variant === "market";
  const backHref = isMarket ? "/market/live" : "/live";

  const createMeta = useMemo(() => readLivestreamMeta(callId), [callId]);

  const streamCall = useMemo(() => {
    if (!client) return null;
    const instance = client.call("livestream", callId);
    configureCallDefaults(instance);
    return instance;
  }, [client, callId]);

  useEffect(() => {
    if (!streamCall || !user?.id) return;

    let cancelled = false;
    notifySentRef.current = false;
    const hostClerkId = user.id;
    const apiVariant = isMarket ? "market" : "community";

    void (async () => {
      try {
        await streamCall.get().catch(() => {});
        await hydrateLiveCallFromActiveSession(streamCall, callId, apiVariant);

        const defaultCommunityTitle =
          user?.fullName?.trim() ||
          user?.firstName?.trim() ||
          user?.username ||
          "Host";
        const customData =
          isMarket && hostClerkId
            ? {
                title: marketProduct?.title ?? "Market Live",
                streamKind: STREAM_KIND_MARKET,
                hostUserId: hostClerkId,
                marketLive: true,
                ...(marketProduct
                  ? {
                      productId: marketProduct.productId,
                      productTitle: marketProduct.title,
                      productPrice: marketProduct.price,
                      productImage: marketProduct.image,
                    }
                  : {}),
              }
            : {
                title: createMeta.title || `${defaultCommunityTitle}'s Live`,
                hostUserId: hostClerkId,
                level: createMeta.level || "home",
                ...(createMeta.category
                  ? { category: createMeta.category }
                  : {}),
              };

        const creatorRejoin =
          isCallCreator(streamCall, hostClerkId) &&
          streamCall.state.endedAt == null;
        const joinAsHost = isHost || creatorRejoin;
        const rejoin = isLiveRejoin(streamCall, hostClerkId);

        if (joinAsHost) {
          if (!rejoin) {
            await streamCall.getOrCreate({
              data: { custom: customData },
            });
          }

          await joinLivestreamAsHost(streamCall, {
            rejoin,
            variant: apiVariant,
          });

          await startLiveSession({
            callId,
            hostClerkId,
            variant: apiVariant,
            roomTitle:
              (typeof customData.title === "string" && customData.title) ||
              "Live",
            custom: customData,
          }).catch(() => {});

          if (!notifySentRef.current && !creatorRejoin) {
            notifySentRef.current = true;
            void notifyLiveStarted({
              hostClerkId,
              callId,
              title:
                (typeof customData.title === "string" && customData.title) ||
                "Live",
            });
          }
        } else {
          await streamCall.join({
            create: false,
            role: "audience",
            video: false,
          });
        }

        if (!cancelled) setCall(streamCall);
      } catch (err) {
        console.error("Live join failed:", err);
        if (!cancelled) setError("Could not join this live stream.");
      }
    })();

    return () => {
      cancelled = true;
      const creator = isCallCreator(streamCall, hostClerkId);
      if (!creator) {
        void leaveLiveViewer(callId).catch(() => {});
      }
      void streamCall.leave({ disconnectOnly: true }).catch(() => {});
      setCall(null);
    };
  }, [
    streamCall,
    callId,
    isHost,
    isMarket,
    marketProduct,
    user?.id,
    user?.fullName,
    user?.firstName,
    user?.username,
    createMeta.title,
    createMeta.level,
    createMeta.category,
  ]);

  if (error) {
    return (
      <div className="flex min-h-[min(100vh,720px)] flex-col items-center justify-center gap-4 p-8">
        <p className="text-muted-foreground">{error}</p>
        <Link href={backHref}>
          <Button variant="outline">Back</Button>
        </Link>
      </div>
    );
  }

  const effectiveIsHost = resolveLiveHostRole(isHost, call, user?.id);

  if (!client || !call) {
    return (
      <FeedSessionSkeleton
        variant="live"
        title={isMarket ? "Market live" : "Live stream"}
      />
    );
  }

  const handleNavigateAway = async () => {
    if (isCallCreator(call, user?.id)) {
      await call.leave({ disconnectOnly: true }).catch(() => {});
    }
    router.push(backHref);
  };

  return (
    <div className="flex min-h-[min(100vh,800px)] flex-col">
      <div className="flex items-center gap-2 border-b border-border px-4 py-3">
        <Button variant="ghost" size="icon" onClick={() => void handleNavigateAway()}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <h1 className="truncate font-bold">
          {isMarket
            ? marketProduct?.title ?? "Market live"
            : createMeta.title?.trim() || "Live stream"}
        </h1>
      </div>
      <div className="flex min-h-0 flex-1 flex-col">
        <RtcSessionProvider call={call}>
          <LivestreamAutoJoin isHost={effectiveIsHost} />
          <LiveCallUI
            variant={variant}
            marketProduct={marketProduct}
            isHost={effectiveIsHost}
            onLeave={() => void handleNavigateAway()}
          />
        </RtcSessionProvider>
      </div>
    </div>
  );
}
