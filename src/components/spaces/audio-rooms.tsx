"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useAuth } from "@clerk/nextjs";
import * as Dialog from "@radix-ui/react-dialog";
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  Mic2,
  Plus,
  RefreshCw,
  Users,
  X,
} from "lucide-react";
import type { Call } from "@stream-io/video-react-sdk";
import { useStreamVideoClient } from "@stream-io/video-react-sdk";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { buildAudioRoomGetOrCreateRequest } from "@/lib/audio-room-call";
import { purgeExpiredEndedCalls } from "@/lib/livestream-calls";
import {
  callListTitle,
  formatEndedAgo,
  getStreamCallDisplayStatus,
  isStreamCallOnAir,
} from "@/lib/stream-call-status";
import { useUserStore } from "@/stores/userStore";
import { cn } from "@/lib/utils";

const CATEGORIES = ["All", "National", "County", "Debates", "Trending"] as const;
type Category = (typeof CATEGORIES)[number];

function LivePulseDot() {
  return (
    <span className="relative flex h-2 w-2">
      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#FE2C55] opacity-60" />
      <span className="relative inline-flex h-2 w-2 rounded-full bg-[#FE2C55]" />
    </span>
  );
}

export function AudioRooms() {
  const client = useStreamVideoClient();
  const { userId } = useAuth();
  const currentLevel = useUserStore((s) => s.currentLevel);
  const userDetails = useUserStore((s) => s.userDetails);

  const [rooms, setRooms] = useState<Call[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [creatingRoom, setCreatingRoom] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [roomTitle, setRoomTitle] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<Category>("All");

  const fetchRooms = useCallback(async () => {
    if (!client) return;
    try {
      const res = await client.queryCalls({
        filter_conditions: { type: "audio_room" },
        sort: [{ field: "created_at", direction: -1 }],
        limit: 25,
      });
      const visible = await purgeExpiredEndedCalls(
        res.calls ?? [],
        userDetails?.clerkId ?? userId ?? undefined,
      );
      setRooms(visible);
    } catch (err) {
      console.error("Audio rooms query:", err);
    }
  }, [client, userDetails?.clerkId, userId]);

  useEffect(() => {
    if (!client) return;
    let cancelled = false;

    const load = async () => {
      await fetchRooms();
      if (!cancelled) setLoading(false);
    };

    void load();
    const interval = setInterval(() => void fetchRooms(), 30_000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [client, fetchRooms]);

  const refresh = async () => {
    setRefreshing(true);
    await fetchRooms();
    setRefreshing(false);
  };

  const matchesCategory = useCallback(
    (room: Call) => {
      if (selectedCategory === "All") return true;
      const cat = (room.state.custom as { category?: string } | undefined)
        ?.category;
      return cat === selectedCategory;
    },
    [selectedCategory],
  );

  const filteredRooms = useMemo(() => {
    const filtered = rooms.filter(matchesCategory);
    return [...filtered].sort((a, b) => {
      const aLive = isStreamCallOnAir(a);
      const bLive = isStreamCallOnAir(b);
      if (aLive === bLive) return 0;
      return aLive ? -1 : 1;
    });
  }, [rooms, matchesCategory]);

  const liveRooms = useMemo(
    () => filteredRooms.filter((r) => isStreamCallOnAir(r)),
    [filteredRooms],
  );

  const createRoom = async () => {
    if (!client || !userId) return;

    try {
      setCreatingRoom(true);
      const id = `audio_${Date.now()}_${userId}`;
      const title =
        roomTitle.trim() ||
        `${userDetails?.nickName ?? userDetails?.firstName ?? "Host"}'s Room`;
      const category =
        selectedCategory === "All" ? "National" : selectedCategory;

      const call = client.call("audio_room", id);
      await call.getOrCreate(
        buildAudioRoomGetOrCreateRequest({
          custom: {
            title,
            category,
            level: currentLevel?.value || "home",
            callMode: "audio",
          },
        }),
      );

      setModalOpen(false);
      setRoomTitle("");
      window.location.href = `/spaces/${call.id}?host=true`;
    } catch (err) {
      console.error("Create audio room:", err);
    } finally {
      setCreatingRoom(false);
    }
  };

  const levelLabel = currentLevel?.value?.toUpperCase() || "ROOMS";

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 border-b border-border/40 bg-background/95 backdrop-blur-xl">
        <div className="flex items-center gap-2 px-3 py-3">
          <Link
            href="/home"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-muted/60"
            aria-label="Back to feed"
          >
            <ChevronLeft className="h-6 w-6" />
          </Link>
          <div className="min-w-0 flex-1 text-center">
            <h1 className="text-xl font-extrabold tracking-wide">Audio</h1>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              {levelLabel}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void refresh()}
            disabled={refreshing}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-muted/60 disabled:opacity-50"
            aria-label="Refresh rooms"
          >
            {refreshing ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <RefreshCw className="h-5 w-5" />
            )}
          </button>
        </div>
      </header>

      <ScrollArea className="flex-1">
        <div className="space-y-4 px-4 pb-28 pt-4">
          {/* Category chips */}
          <div className="flex gap-5 overflow-x-auto pb-1 scrollbar-none">
            {CATEGORIES.map((item) => {
              const active = item === selectedCategory;
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => setSelectedCategory(item)}
                  className={cn(
                    "shrink-0 border-b-2 pb-1.5 text-sm font-semibold transition-colors",
                    active
                      ? "border-[#FE2C55] text-foreground"
                      : "border-transparent text-muted-foreground hover:text-foreground",
                  )}
                >
                  {item}
                </button>
              );
            })}
          </div>

          {/* Start a room — matches mobile / broadcast desk CTA */}
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="group w-full overflow-hidden rounded-2xl bg-gradient-to-r from-[#7B2FF7] to-[#FE2C55] p-4 text-left shadow-lg transition-transform hover:scale-[1.01] active:scale-[0.99]"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white/20">
                <Mic2 className="h-5 w-5 text-white" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-base font-extrabold text-white">Open space</p>
                <p className="text-xs text-white/85">
                  Host a live audio conversation
                </p>
              </div>
              <ChevronRight className="h-5 w-5 text-white/90" />
            </div>
          </button>

          {/* On air strip */}
          <div className="flex items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3.5">
            <div className="flex items-center gap-2">
              <LivePulseDot />
              <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#FE2C55]">
                On air
              </span>
            </div>
            <span className="text-2xl font-extrabold tabular-nums">
              {liveRooms.length}
            </span>
            <span className="flex-1 text-xs text-muted-foreground">
              active {liveRooms.length === 1 ? "room" : "rooms"} in{" "}
              {selectedCategory === "All" ? "all categories" : selectedCategory}
            </span>
          </div>

          {/* Featured live room */}
          {liveRooms[0] ? (
            <Link
              href={`/spaces/${liveRooms[0].id}`}
              className="block overflow-hidden rounded-2xl bg-gradient-to-br from-[#7B2FF7] via-[#9b4dff] to-[#FE2C55] p-5 shadow-md transition-opacity hover:opacity-95"
            >
              <div className="mb-2 flex items-center gap-2">
                <span className="rounded-md bg-black/25 px-2 py-0.5 text-[10px] font-extrabold text-white">
                  LIVE
                </span>
                <span className="text-[11px] font-semibold text-white/80">
                  {(liveRooms[0].state.custom as { category?: string })?.category ||
                    "Room"}
                </span>
              </div>
              <p className="text-lg font-extrabold leading-snug text-white">
                {callListTitle(liveRooms[0])}
              </p>
              <div className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-white">
                <Users className="h-3.5 w-3.5" />
                {liveRooms[0].state.participants?.length ?? 0} listening
              </div>
            </Link>
          ) : null}

          <h2 className="text-base font-extrabold">Rooms</h2>

          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-violet-400" />
            </div>
          ) : filteredRooms.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-muted/20 px-6 py-10 text-center">
              <Mic2 className="mx-auto h-10 w-10 text-muted-foreground/50" />
              <p className="mt-3 font-semibold">Nothing on air</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Start a stream or open an audio room
              </p>
              <div className="mt-4 flex justify-center gap-2">
                <Link href="/live">
                  <Button
                    size="sm"
                    variant="secondary"
                    className="rounded-full font-bold"
                  >
                    Go live
                  </Button>
                </Link>
                <Button
                  size="sm"
                  className="rounded-full bg-gradient-to-r from-[#7B2FF7] to-[#FE2C55] font-bold hover:opacity-90"
                  onClick={() => setModalOpen(true)}
                >
                  Open space
                </Button>
              </div>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {filteredRooms.map((room) => {
                const status = getStreamCallDisplayStatus(room);
                const title = callListTitle(room);
                const host = room.state.createdBy?.name ?? "Host";
                const live = status === "live";
                const ended = status === "ended";

                const inner = (
                  <>
                    <div
                      className={cn(
                        "flex h-12 w-12 shrink-0 items-center justify-center rounded-xl",
                        live
                          ? "bg-gradient-to-br from-cyan-400/30 to-violet-500/40"
                          : "bg-muted",
                      )}
                    >
                      <Mic2
                        className={cn(
                          "h-6 w-6",
                          live ? "text-violet-500" : "text-muted-foreground",
                        )}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="mb-0.5 flex items-center gap-2">
                        {live ? (
                          <span className="rounded bg-[#FE2C55]/15 px-1.5 py-0.5 text-[10px] font-extrabold text-[#FE2C55]">
                            LIVE
                          </span>
                        ) : ended ? (
                          <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-bold text-muted-foreground">
                            ENDED
                          </span>
                        ) : (
                          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                            OFFLINE
                          </span>
                        )}
                      </div>
                      <p
                        className={cn(
                          "truncate font-bold",
                          !live && "text-muted-foreground",
                        )}
                      >
                        {title}
                      </p>
                      <p className="truncate text-sm text-muted-foreground">
                        {host}
                        {live
                          ? ` · ${room.state.participants?.length ?? 0} in room`
                          : ended
                            ? ""
                            : " · Not live yet"}
                      </p>
                      {!live ? (
                        <p className="mt-0.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          {ended ? formatEndedAgo(room) : "Waiting to start"}
                        </p>
                      ) : null}
                    </div>
                    {live ? (
                      <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
                    ) : null}
                  </>
                );

                if (!live) {
                  return (
                    <li
                      key={room.id}
                      className="flex items-center gap-3 rounded-2xl border border-border bg-card/60 p-3.5 opacity-75"
                    >
                      {inner}
                    </li>
                  );
                }

                return (
                  <li key={room.id}>
                    <Link
                      href={`/spaces/${room.id}`}
                      className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3.5 transition-colors hover:bg-accent/40"
                    >
                      {inner}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </ScrollArea>

      <div className="sticky bottom-0 z-10 flex justify-end px-4 pb-6 pt-2">
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-[#7B2FF7] to-[#FE2C55] text-white shadow-lg transition-transform hover:scale-105 active:scale-95"
          aria-label="Create audio room"
        >
          <Plus className="h-7 w-7" />
        </button>
      </div>

      <Dialog.Root open={modalOpen} onOpenChange={setModalOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm" />
          <Dialog.Content className="fixed bottom-0 left-1/2 z-50 w-full max-w-[600px] -translate-x-1/2 rounded-t-2xl border border-border bg-card p-6 shadow-xl outline-none">
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-muted" />
            <div className="mb-4 flex items-center justify-between">
              <Dialog.Title className="text-lg font-extrabold">
                Create audio space
              </Dialog.Title>
              <Dialog.Close asChild>
                <button
                  type="button"
                  className="rounded-full p-1 hover:bg-muted"
                  aria-label="Close"
                >
                  <X className="h-5 w-5" />
                </button>
              </Dialog.Close>
            </div>
            <p className="mb-3 text-sm text-muted-foreground">
              Category:{" "}
              <span className="font-semibold text-foreground">
                {selectedCategory === "All" ? "National" : selectedCategory}
              </span>
            </p>
            <input
              type="text"
              placeholder="Room title"
              value={roomTitle}
              onChange={(e) => setRoomTitle(e.target.value)}
              maxLength={60}
              className="mb-4 w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none ring-primary/30 focus:ring-2"
              onKeyDown={(e) => {
                if (e.key === "Enter") void createRoom();
              }}
            />
            <Button
              className="w-full rounded-xl bg-gradient-to-r from-[#7B2FF7] to-[#FE2C55] font-bold hover:opacity-90"
              disabled={creatingRoom}
              onClick={() => void createRoom()}
            >
              {creatingRoom ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                "Go live in audio"
              )}
            </Button>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
