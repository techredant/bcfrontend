"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@clerk/nextjs";
import { Radio, Plus } from "lucide-react";
import { useStreamVideoClient } from "@stream-io/video-react-sdk";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";

type LiveCall = {
  id: string;
  cid?: string;
  custom?: { title?: string };
};

export function LiveDashboard() {
  const client = useStreamVideoClient();
  const { userId } = useAuth();
  const [calls, setCalls] = useState<LiveCall[]>([]);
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
          setCalls(
            (response.calls ?? []).map((c) => ({
              id: c.id,
              cid: c.cid,
              custom: (c.state as { custom?: { title?: string } })?.custom,
            })),
          );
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
            Stream Video livestreams — same channels as mobile
          </p>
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
            <p className="mt-4 font-semibold">No live streams right now</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Start broadcasting or check back later.
            </p>
          </div>
        ) : (
          <div className="grid gap-3">
            {calls.map((call) => (
              <Link
                key={call.id}
                href={`/live/${call.id}`}
                className="flex items-center gap-4 rounded-xl border border-border bg-card p-4 transition-colors hover:bg-accent/40"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-500/20">
                  <Radio className="h-6 w-6 text-red-500" />
                </div>
                <div>
                  <p className="font-semibold">
                    {call.custom?.title ?? `Live ${call.id}`}
                  </p>
                  <p className="text-sm text-red-400">LIVE</p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </ScrollArea>
    </div>
  );
}
