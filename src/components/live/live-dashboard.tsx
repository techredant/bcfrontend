"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useAuth } from "@clerk/nextjs";
import { Radio, Plus } from "lucide-react";
import type { Call } from "@stream-io/video-react-sdk";
import { useStreamVideoClient } from "@stream-io/video-react-sdk";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { isCommunityLiveCall } from "@/lib/market-live";
import {
  callListTitle,
  formatEndedAgo,
  getStreamCallDisplayStatus,
  sortCallsForDisplay,
} from "@/lib/stream-call-status";

export function LiveDashboard() {
  const client = useStreamVideoClient();
  const { userId } = useAuth();
  const [calls, setCalls] = useState<Call[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!client) return;
    let cancelled = false;

    const load = async () => {
      try {
        const response = await client.queryCalls({
          filter_conditions: {
            type: "livestream",
          },
          sort: [{ field: "created_at", direction: -1 }],
          limit: 25,
        });
        if (!cancelled) {
          const community = (response.calls ?? []).filter(isCommunityLiveCall);
          setCalls(sortCallsForDisplay(community));
        }
      } catch (err) {
        console.error("Live calls query:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [client]);

  const onAirCount = useMemo(
    () => calls.filter((c) => getStreamCallDisplayStatus(c) === "live").length,
    [calls],
  );

  const startLive = async () => {
    if (!client || !userId) return;
    const call = client.call("livestream", `live-${userId}-${Date.now()}`);
    await call.getOrCreate();
    await call.join({ create: true });
    window.location.href = `/live/${call.id}?host=true`;
  };

  return (
    <div className="p-4">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Live</h1>
          <p className="text-sm text-muted-foreground">
            Community livestreams — market selling is separate
          </p>
          <Link
            href="/market/live"
            className="mt-1 inline-block text-sm font-medium text-[#FE2C55] hover:underline"
          >
            Market live selling →
          </Link>
        </div>
        <Button onClick={startLive}>
          <Plus className="h-4 w-4" />
          Go live
        </Button>
      </div>

      <ScrollArea className="h-[calc(100vh-180px)]">
        {loading ? (
          <p className="text-muted-foreground">Loading streams…</p>
        ) : calls.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border p-12 text-center">
            <Radio className="mx-auto h-12 w-12 text-muted-foreground" />
            <p className="mt-4 font-semibold">No livestreams yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Start broadcasting or check back later.
            </p>
          </div>
        ) : (
          <div className="grid gap-3">
            {onAirCount > 0 ? (
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {onAirCount} on air
              </p>
            ) : null}
            {calls.map((call) => {
              const status = getStreamCallDisplayStatus(call);
              const title = callListTitle(call);
              const host = call.state.createdBy?.name ?? "Broadcaster";
              const ended = status === "ended";
              const live = status === "live";

              const row = (
                <>
                  <div
                    className={cn(
                      "flex h-12 w-12 items-center justify-center rounded-full",
                      live && "bg-red-500/20",
                      status === "offline" && "bg-muted",
                      ended && "bg-muted",
                    )}
                  >
                    <Radio
                      className={cn(
                        "h-6 w-6",
                        live && "text-red-500",
                        !live && "text-muted-foreground",
                      )}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p
                      className={cn(
                        "font-semibold truncate",
                        ended && "text-muted-foreground",
                      )}
                    >
                      {title}
                    </p>
                    <p className="text-sm text-muted-foreground truncate">
                      {host}
                      {live
                        ? ` · ${call.state.participants?.length ?? 0} watching`
                        : null}
                    </p>
                    <p
                      className={cn(
                        "text-xs font-semibold uppercase tracking-wide mt-0.5",
                        live && "text-red-400",
                        status === "offline" && "text-amber-600 dark:text-amber-400",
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
                  href={`/live/${call.id}`}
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
