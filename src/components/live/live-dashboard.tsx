"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useAuth } from "@clerk/nextjs";
import { Radio, Plus } from "lucide-react";
import type { RtcCall } from "@/lib/rtc/rtc-call";
import { useStreamVideoClient } from "@/lib/rtc";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { isCommunityLiveCall } from "@/lib/market-live";
import {
  callListTitle,
  getStreamCallDisplayStatus,
  sortCallsForDisplay,
} from "@/lib/stream-call-status";
import { joinLivestreamAsHost } from "@/lib/call-media";

export function LiveDashboard() {
  const client = useStreamVideoClient();
  const { userId } = useAuth();
  const [calls, setCalls] = useState<RtcCall[]>([]);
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

  const onAirCalls = useMemo(
    () => calls.filter((c) => getStreamCallDisplayStatus(c) === "live"),
    [calls],
  );

  const onAirCount = onAirCalls.length;

  const startLive = async () => {
    if (!client || !userId) return;
    const call = client.call("livestream", `live-${userId}-${Date.now()}`);
    await call.getOrCreate({
      data: { custom: { title: "Live", hostUserId: userId } },
    });
    await joinLivestreamAsHost(call, { variant: "community" });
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
        ) : onAirCalls.length === 0 ? (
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
            {onAirCalls.map((call) => {
              const title = callListTitle(call);
              const host = call.state.createdBy?.name ?? "Broadcaster";

              return (
                <Link
                  key={call.id}
                  href={`/live/${call.id}`}
                  className="flex items-center gap-4 rounded-xl border border-border bg-card p-4 transition-colors hover:bg-accent/40"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-500/20">
                    <Radio className="h-6 w-6 text-red-500" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{title}</p>
                    <p className="truncate text-sm text-muted-foreground">
                      {host}
                      {` · ${call.state.participants?.length ?? 0} watching`}
                    </p>
                    <p className="mt-0.5 text-xs font-semibold uppercase tracking-wide text-red-400">
                      Live
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </ScrollArea>
    </div>
  );
}
