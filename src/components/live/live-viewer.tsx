"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useUser } from "@clerk/nextjs";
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
import { StreamConnectionOverlay } from "@/components/call/stream-connection-overlay";
import { MarketLiveProductRail } from "@/components/market/market-live-product-rail";
import {
  productFromLiveCustom,
  STREAM_KIND_MARKET,
  type MarketLiveProduct,
} from "@/lib/market-live";
import { notifyLiveStarted } from "@/lib/notify-live-started";
import { configureCallDefaults } from "@/lib/stream-call-lifecycle";

type Variant = "community" | "market";

function LivestreamAutoJoin({ isHost }: { isHost: boolean }) {
  const call = useCall();
  const { useIsCallLive, useCallCallingState } = useCallStateHooks();
  const isLive = useIsCallLive();
  const callingState = useCallCallingState();

  useEffect(() => {
    if (isHost || !call || !isLive) return;
    if (callingState !== CallingState.IDLE) return;
    void call.join({ create: false, maxJoinRetries: 3 }).catch((err) => {
      console.warn("[Live] auto-join failed:", err);
    });
  }, [call, isHost, isLive, callingState]);

  useEffect(() => {
    if (isHost || !call || callingState !== CallingState.JOINED) return;
    call.setIncomingVideoEnabled(true);
  }, [call, isHost, callingState]);

  return null;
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
  const {
    useCallCallingState,
    useIsCallLive,
    useCallEndedAt,
  } = useCallStateHooks();
  const callingState = useCallCallingState();
  const isLive = useIsCallLive();
  const endedAt = useCallEndedAt();
  const isMarket = variant === "market";

  const custom = call?.state?.custom as Record<string, unknown> | undefined;
  const fromCall = productFromLiveCustom(custom);
  const featuredProductId =
    marketProduct?.productId ?? fromCall?.productId ?? undefined;
  const hostUserId =
    (typeof custom?.hostUserId === "string" && custom.hostUserId) ||
    call?.state.createdBy?.id;

  const hangup = async () => {
    if (call?.isCreatedByMe) {
      await call.endCall();
    } else {
      await call?.leave();
    }
    onLeave();
  };

  if (endedAt != null || callingState === CallingState.LEFT) {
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
        <LivestreamLayout />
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
      <div className="border-t border-white/10 bg-[#0b0b0f] px-6 py-5">
        <BroadcastActiveCallControls
          showCamera={isHost}
          onHangup={hangup}
        />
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
  const client = useStreamVideoClient();
  const { user } = useUser();
  const [call, setCall] = useState<ReturnType<
    NonNullable<typeof client>["call"]
  > | null>(null);
  const [error, setError] = useState<string | null>(null);
  const notifySentRef = useRef(false);
  const isMarket = variant === "market";
  const backHref = isMarket ? "/market/live" : "/live";

  const streamCall = useMemo(() => {
    if (!client) return null;
    const instance = client.call("livestream", callId);
    configureCallDefaults(instance);
    return instance;
  }, [client, callId]);

  useEffect(() => {
    if (!streamCall) return;

    let cancelled = false;
    notifySentRef.current = false;

    void (async () => {
      try {
        if (isHost) {
          await streamCall.getOrCreate({
            data: {
              custom: isMarket && user?.id
                ? {
                    title: marketProduct?.title ?? "Market Live",
                    streamKind: STREAM_KIND_MARKET,
                    hostUserId: user.id,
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
                : undefined,
              settings_override: {
                backstage: {
                  enabled: true,
                  join_ahead_time_seconds: 0,
                },
              },
            },
          });
          await streamCall.camera.enable();
          await streamCall.microphone.enable();
          await streamCall.join({ create: true, maxJoinRetries: 3 });
          await streamCall.goLive();
          if (user?.id && !notifySentRef.current) {
            notifySentRef.current = true;
            void notifyLiveStarted({
              hostClerkId: user.id,
              callId,
              title: marketProduct?.title ?? "Market Live",
            });
          }
        } else {
          await streamCall.join({ create: false, maxJoinRetries: 3 });
          streamCall.setIncomingVideoEnabled(true);
        }

        if (!cancelled) setCall(streamCall);
      } catch (err) {
        console.error("Live join failed:", err);
        if (!cancelled) setError("Could not join this live stream.");
      }
    })();

    return () => {
      cancelled = true;
      void streamCall.leave().catch(() => {});
      setCall(null);
    };
  }, [streamCall, callId, isHost, isMarket, marketProduct, user?.id]);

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
        <Link href={backHref}>
          <Button variant="outline">Back</Button>
        </Link>
      </div>
    );
  }

  if (!call) {
    return (
      <div className="flex h-full items-center justify-center bg-black text-white">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-0px)] flex-col">
      <div className="flex items-center gap-2 border-b border-border px-4 py-3">
        <Link href={backHref}>
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <h1 className="font-bold">
          {isMarket ? "Market live" : "Live stream"}
        </h1>
      </div>
      <div className="flex min-h-0 flex-1 flex-col">
        <StreamCall call={call}>
          <LivestreamAutoJoin isHost={isHost} />
          <LiveCallUI
            variant={variant}
            marketProduct={marketProduct}
            isHost={isHost}
            onLeave={() => window.location.assign(backHref)}
          />
        </StreamCall>
      </div>
    </div>
  );
}
