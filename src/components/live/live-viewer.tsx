"use client";

import { useEffect, useState } from "react";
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
import { MarketLiveProductRail } from "@/components/market/market-live-product-rail";
import {
  productFromLiveCustom,
  STREAM_KIND_MARKET,
  type MarketLiveProduct,
} from "@/lib/market-live";
import { notifyLiveStarted } from "@/lib/notify-live-started";

type Variant = "community" | "market";

function LiveCallUI({
  onLeave,
  variant,
  marketProduct,
}: {
  onLeave: () => void;
  variant: Variant;
  marketProduct?: MarketLiveProduct | null;
}) {
  const call = useCall();
  const { useCallCallingState } = useCallStateHooks();
  const callingState = useCallCallingState();
  const isMarket = variant === "market";

  const custom = call?.state?.custom as Record<string, unknown> | undefined;
  const fromCall = productFromLiveCustom(custom);
  const featuredProductId =
    marketProduct?.productId ?? fromCall?.productId ?? undefined;
  const hostUserId =
    (typeof custom?.hostUserId === "string" && custom.hostUserId) ||
    call?.state.createdBy?.id;

  if (callingState === CallingState.LEFT) {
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
      <div className="relative flex min-h-0 flex-1 flex-col">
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
        <BroadcastActiveCallControls showCamera onHangup={hangup} />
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
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isMarket = variant === "market";
  const backHref = isMarket ? "/market/live" : "/live";

  useEffect(() => {
    if (!client || !callId) return;

    let cancelled = false;
    const call = client.call("livestream", callId);

    void (async () => {
      try {
        if (isHost) {
          if (isMarket && user?.id) {
            await call.getOrCreate({
              data: {
                custom: {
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
                },
              },
            });
          } else {
            await call.getOrCreate();
          }
          await call.camera.enable();
          await call.microphone.enable();
          await call.join({ create: true });
          if (isHost) {
            await call.goLive();
            if (user?.id) {
              void notifyLiveStarted({
                hostClerkId: user.id,
                callId,
                title: marketProduct?.title ?? "Market Live",
              });
            }
          }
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
  }, [client, callId, isHost, isMarket, marketProduct, user?.id]);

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
          <LiveCallUI
            variant={variant}
            marketProduct={marketProduct}
            onLeave={() => window.location.assign(backHref)}
          />
        </StreamCall>
      </div>
    </div>
  );
}
