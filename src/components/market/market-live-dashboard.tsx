"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useUser } from "@clerk/nextjs";
import { ArrowLeft, Loader2, Plus, Radio } from "lucide-react";
import type { Call } from "@stream-io/video-react-sdk";
import { useStreamVideoClient } from "@stream-io/video-react-sdk";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import {
  isMarketLiveCall,
  marketLiveCallId,
  marketLiveHostPath,
  marketLiveWatchPath,
  parseMarketLiveSearchParams,
  STREAM_KIND_MARKET,
  type MarketLiveProduct,
} from "@/lib/market-live";
import {
  callListTitle,
  formatEndedAgo,
  getStreamCallDisplayStatus,
  sortCallsForDisplay,
} from "@/lib/stream-call-status";

export function MarketLiveDashboard() {
  const client = useStreamVideoClient();
  const { user } = useUser();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [calls, setCalls] = useState<Call[]>([]);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const autoStartRef = useRef(false);

  const pendingProduct = parseMarketLiveSearchParams(searchParams);
  const shouldAutoStart = searchParams.get("startMarketLive") === "1";

  const loadCalls = useCallback(async () => {
    if (!client) return;
    try {
      const response = await client.queryCalls({
        filter_conditions: { type: "livestream" },
        sort: [{ field: "created_at", direction: -1 }],
        limit: 40,
      });
      const marketOnly = (response.calls ?? []).filter(isMarketLiveCall);
      setCalls(sortCallsForDisplay(marketOnly));
    } catch (err) {
      console.error("Market live query:", err);
    } finally {
      setLoading(false);
    }
  }, [client]);

  useEffect(() => {
    void loadCalls();
  }, [loadCalls]);

  const startMarketLive = useCallback(
    async (product?: MarketLiveProduct | null) => {
      if (!client || !user?.id || starting) return;
      setStarting(true);
      try {
        const callId = marketLiveCallId(user.id, product?.productId);
        const call = client.call("livestream", callId);
        await call.getOrCreate({
          data: {
            custom: {
              title: product?.title ?? "Market Live",
              streamKind: STREAM_KIND_MARKET,
              hostUserId: user.id,
              marketLive: true,
              ...(product
                ? {
                    productId: product.productId,
                    productTitle: product.title,
                    productPrice: product.price,
                    productImage: product.image,
                  }
                : {}),
            },
          },
        });
        router.push(marketLiveHostPath(callId, product ?? undefined));
      } catch (err) {
        console.error("Start market live failed:", err);
      } finally {
        setStarting(false);
      }
    },
    [client, router, starting, user?.id],
  );

  useEffect(() => {
    if (!shouldAutoStart || autoStartRef.current || !client || !user?.id) return;
    autoStartRef.current = true;
    void startMarketLive(pendingProduct);
  }, [
    shouldAutoStart,
    client,
    user?.id,
    pendingProduct,
    startMarketLive,
  ]);

  const onAirCount = calls.filter(
    (c) => getStreamCallDisplayStatus(c) === "live",
  ).length;

  return (
    <div className="p-4">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/market"
            className="rounded-lg p-2 hover:bg-muted"
            aria-label="Back to marketplace"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold">Market live</h1>
            <p className="text-sm text-muted-foreground">
              Sell and showcase products on stream
            </p>
          </div>
        </div>
        <Button
          disabled={starting || !user?.id}
          onClick={() => void startMarketLive(pendingProduct)}
          className="bg-[#FE2C55] hover:bg-[#e5284f]"
        >
          {starting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Plus className="h-4 w-4" />
          )}
          Go live
        </Button>
      </header>

      <ScrollArea className="h-[calc(100vh-200px)]">
        {loading ? (
          <p className="text-muted-foreground">Loading market streams…</p>
        ) : calls.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border p-12 text-center">
            <Radio className="mx-auto h-12 w-12 text-[#FE2C55]" />
            <p className="mt-4 font-semibold">No market livestreams yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Go live from here or from a product listing to reach buyers.
            </p>
          </div>
        ) : (
          <div className="grid gap-3">
            {onAirCount > 0 ? (
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {onAirCount} selling live
              </p>
            ) : null}
            {calls.map((call) => {
              const status = getStreamCallDisplayStatus(call);
              const title = callListTitle(call);
              const host = call.state.createdBy?.name ?? "Seller";
              const ended = status === "ended";
              const live = status === "live";
              const href = marketLiveWatchPath(call.id);

              const row = (
                <>
                  <div
                    className={cn(
                      "flex h-12 w-12 items-center justify-center rounded-full",
                      live && "bg-[#FE2C55]/20",
                      !live && "bg-muted",
                    )}
                  >
                    <Radio
                      className={cn(
                        "h-6 w-6",
                        live ? "text-[#FE2C55]" : "text-muted-foreground",
                      )}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p
                      className={cn(
                        "truncate font-semibold",
                        ended && "text-muted-foreground",
                      )}
                    >
                      {title}
                    </p>
                    <p className="truncate text-sm text-muted-foreground">
                      {host}
                      {live
                        ? ` · ${call.state.participants?.length ?? 0} watching`
                        : null}
                    </p>
                    <p
                      className={cn(
                        "mt-0.5 text-xs font-semibold uppercase tracking-wide",
                        live && "text-[#FE2C55]",
                        ended && "text-muted-foreground",
                      )}
                    >
                      {live
                        ? "Live"
                        : status === "offline"
                          ? "Not live"
                          : formatEndedAgo(call)}
                    </p>
                  </div>
                </>
              );

              if (ended) {
                return (
                  <div
                    key={call.id}
                    className="flex items-center gap-4 rounded-xl border border-border bg-card/60 p-4 opacity-80"
                  >
                    {row}
                  </div>
                );
              }

              return (
                <Link
                  key={call.id}
                  href={href}
                  className="flex items-center gap-4 rounded-xl border border-border bg-card p-4 transition-colors hover:bg-accent/40"
                >
                  {row}
                </Link>
              );
            })}
          </div>
        )}
      </ScrollArea>
    </div>
  );
}
