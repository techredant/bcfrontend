"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Mic2, Plus } from "lucide-react";
import { useAuth } from "@clerk/nextjs";
import type { Call } from "@stream-io/video-react-sdk";
import { useStreamVideoClient } from "@stream-io/video-react-sdk";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  callListTitle,
  formatEndedAgo,
  getStreamCallDisplayStatus,
  sortCallsForDisplay,
} from "@/lib/stream-call-status";

export function AudioRooms() {
  const client = useStreamVideoClient();
  const { userId } = useAuth();
  const [rooms, setRooms] = useState<Call[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!client) return;
    let cancelled = false;

    void client
      .queryCalls({
        filter_conditions: { type: "audio_room" },
        sort: [{ field: "created_at", direction: -1 }],
        limit: 20,
      })
      .then((res) => {
        if (!cancelled) {
          setRooms(sortCallsForDisplay(res.calls ?? []));
        }
      })
      .catch(console.error)
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [client]);

  const onAirCount = useMemo(
    () => rooms.filter((c) => getStreamCallDisplayStatus(c) === "live").length,
    [rooms],
  );

  const createRoom = async () => {
    if (!client || !userId) return;
    const call = client.call("audio_room", `space-${userId}-${Date.now()}`);
    await call.getOrCreate({
      data: {
        custom: { title: "New Space", callMode: "audio" },
      },
    });
    window.location.href = `/spaces/${call.id}?host=true`;
  };

  return (
    <div className="p-4">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Spaces</h1>
          <p className="text-sm text-muted-foreground">
            Audio rooms via Stream Calls — synced with mobile
          </p>
        </div>
        <Button onClick={createRoom}>
          <Plus className="h-4 w-4" />
          Start space
        </Button>
      </div>

      {loading ? (
        <p className="text-muted-foreground">Loading spaces…</p>
      ) : rooms.length === 0 ? (
        <p className="py-12 text-center text-muted-foreground">
          No spaces yet. Start one to gather your community.
        </p>
      ) : (
        <div className="grid gap-3">
          {onAirCount > 0 ? (
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {onAirCount} live now
            </p>
          ) : null}
          {rooms.map((room) => {
            const status = getStreamCallDisplayStatus(room);
            const title = callListTitle(room);
            const host = room.state.createdBy?.name ?? "Host";
            const ended = status === "ended";
            const live = status === "live";

            const row = (
              <>
                <div
                  className={cn(
                    "flex h-12 w-12 items-center justify-center rounded-full",
                    live && "bg-violet-500/20",
                    !live && "bg-muted",
                  )}
                >
                  <Mic2
                    className={cn(
                      "h-6 w-6",
                      live && "text-violet-400",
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
                      ? ` · ${room.state.participants?.length ?? 0} in room`
                      : ended
                        ? " · Session ended"
                        : " · Not live yet"}
                  </p>
                  <p
                    className={cn(
                      "text-xs font-semibold uppercase tracking-wide mt-0.5",
                      live && "text-violet-400",
                      status === "offline" && "text-amber-600 dark:text-amber-400",
                      ended && "text-muted-foreground",
                    )}
                  >
                    {live
                      ? "Live"
                      : status === "offline"
                        ? "Not live"
                        : formatEndedAgo(room)}
                  </p>
                </div>
              </>
            );

            if (ended) {
              return (
                <div
                  key={room.id}
                  className="flex items-center gap-4 rounded-xl border border-border bg-card/60 p-4 opacity-80"
                >
                  {row}
                </div>
              );
            }

            return (
              <Link
                key={room.id}
                href={`/spaces/${room.id}`}
                className="flex items-center gap-4 rounded-xl border border-border p-4 transition-colors hover:bg-accent/40"
              >
                {row}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
