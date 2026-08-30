"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/providers/auth-provider";
import { Radio, Plus } from "lucide-react";
import type { RtcCall } from "@/lib/rtc/rtc-call";
import { useStreamVideoClient } from "@/lib/rtc";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { CreateLivestreamSheet } from "@/components/live/create-livestream-sheet";
import { isCommunityLiveCall } from "@/lib/market-live";
import { liveCallHref } from "@/lib/live-host";
import {
  communityLiveCallId,
  liveCategoryLabel,
  writeLivestreamMeta,
} from "@/lib/livestream-call";
import {
  callListTitle,
  getStreamCallDisplayStatus,
  sortCallsForDisplay,
} from "@/lib/stream-call-status";
import { useUserStore } from "@/stores/userStore";

export function LiveDashboard() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();
  const client = useStreamVideoClient();
  const { userId } = useAuth();
  const currentLevel = useUserStore((s) => s.currentLevel);
  const userDetails = useUserStore((s) => s.userDetails);

  const [calls, setCalls] = useState<RtcCall[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [streamTitle, setStreamTitle] = useState("");
  const [startingLive, setStartingLive] = useState(false);

  const categoryLabel = liveCategoryLabel(currentLevel?.type);

  useEffect(() => {
    if (searchParams.get("create") === "1") {
      setModalOpen(true);
    }
  }, [searchParams]);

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
    if (!userId) return;

    try {
      setStartingLive(true);
      const level = currentLevel?.value || "home";
      const callId = communityLiveCallId(userId, level);
      const title =
        streamTitle.trim() ||
        `${userDetails?.nickName ?? userDetails?.firstName ?? "Host"}'s Live`;

      writeLivestreamMeta(callId, {
        title,
        category: categoryLabel,
        level,
      });

      setModalOpen(false);
      setStreamTitle("");
      startTransition(() => {
        router.push(`/live/${callId}?host=true`);
      });
    } catch (err) {
      console.error("Start live:", err);
    } finally {
      setStartingLive(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col">
      <div className="p-4 pb-24">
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
          <Button onClick={() => setModalOpen(true)}>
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
              <Button
                className="mt-4 rounded-xl bg-gradient-to-r from-[#7B2FF7] to-[#FE2C55] font-bold hover:opacity-90"
                onClick={() => setModalOpen(true)}
              >
                Go live
              </Button>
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
                    href={liveCallHref(call.id, call, userId)}
                    className="flex items-center gap-4 rounded-xl border border-border bg-card p-4 transition-colors hover:bg-accent/40"
                  >
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-500/20">
                      <Radio className="h-6 w-6 text-red-500" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{title}</p>
                      <p className="truncate text-sm text-muted-foreground">
                        {host}
                        {` · ${Number(call.state.custom?.joinedCount ?? call.state.participants?.length ?? 0)} joined`}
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

      <div className="sticky bottom-0 z-10 flex justify-end px-4 pb-6 pt-2">
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-[#7B2FF7] to-[#FE2C55] text-white shadow-lg transition-transform hover:scale-105 active:scale-95"
          aria-label="Create livestream"
        >
          <Plus className="h-7 w-7" />
        </button>
      </div>

      <CreateLivestreamSheet
        open={modalOpen}
        onOpenChange={setModalOpen}
        categoryLabel={categoryLabel}
        streamTitle={streamTitle}
        onStreamTitleChange={setStreamTitle}
        onSubmit={startLive}
        submitting={startingLive}
      />
    </div>
  );
}
