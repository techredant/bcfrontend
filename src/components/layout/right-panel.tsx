"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/providers/auth-provider";
import {
  Search,
  Radio,
  Mic2,
  MapPin,
  Megaphone,
  Users,
  Flame,
  ChevronRight,
  Sparkles,
} from "lucide-react";
import type { RtcCall } from "@/lib/rtc/rtc-call";
import { useStreamVideoClient } from "@/lib/rtc";
import { useStreamStatus } from "@/components/providers/stream-providers";
import { isAudioRoomCall } from "@/lib/market-live";
import { isStreamCallOnAir } from "@/lib/stream-call-status";
import { useUserStore } from "@/stores/userStore";
import { useUiStore } from "@/stores/uiStore";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  panelCard,
  panelCardHover,
  panelItemHover,
} from "@/components/layout/panel-card-styles";
import { liveCallHref } from "@/lib/live-host";
import { cn } from "@/lib/utils";

const itemLift = panelItemHover;

type AgendaItem = {
  tag: string;
  label: string;
  category: "National" | "County" | "Debate";
  posts: string;
  heat: "hot" | "rising" | "steady";
};

type SuggestedVoice = {
  name: string;
  role: string;
  initials: string;
  accent: string;
};

const agendaItems: AgendaItem[] = [
  {
    tag: "county-budget-2026",
    label: "County budget hearings",
    category: "National",
    posts: "2.4K",
    heat: "hot",
  },
  {
    tag: "ward-development",
    label: "Ward development funds",
    category: "County",
    posts: "1.8K",
    heat: "rising",
  },
  {
    tag: "town-hall-live",
    label: "Live town hall Q&A",
    category: "Debate",
    posts: "956",
    heat: "hot",
  },
  {
    tag: "verified-voices",
    label: "Verified community leaders",
    category: "National",
    posts: "712",
    heat: "steady",
  },
];

const suggestedVoices: SuggestedVoice[] = [
  {
    name: "Hon. Amina K.",
    role: "MCA · Westlands",
    initials: "AK",
    accent: "from-emerald-500/30 to-teal-600/10",
  },
  {
    name: "Citizen Desk",
    role: "Verified analyst",
    initials: "CD",
    accent: "from-violet-500/30 to-purple-600/10",
  },
  {
    name: "Youth Caucus",
    role: "County debate host",
    initials: "YC",
    accent: "from-amber-500/30 to-orange-600/10",
  },
];

const LEVEL_TYPE_LABELS: Record<string, string> = {
  home: "National",
  county: "County",
  constituency: "Constituency",
  ward: "Ward",
};

const LEVEL_SUBTITLES: Record<string, string> = {
  home: "Posts and live rooms tuned to national level",
  county: "Posts and live rooms tuned to this county",
  constituency: "Posts and live rooms tuned to this constituency",
  ward: "Posts and live rooms tuned to this ward",
};

const categoryStyles: Record<AgendaItem["category"], { chip: string }> = {
  National: {
    chip: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  },
  County: {
    chip: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  },
  Debate: {
    chip: "bg-violet-500/15 text-violet-700 dark:text-violet-400",
  },
};

function callTitle(call: RtcCall): string {
  const custom = call.state.custom as { title?: string } | undefined;
  return custom?.title?.trim() || "Untitled broadcast";
}

function LiveDot({ className }: { className?: string }) {
  return (
    <span className={cn("relative flex h-2.5 w-2.5", className)}>
      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#FE2C55] opacity-60" />
      <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#FE2C55]" />
    </span>
  );
}

function SectionLabel({
  icon: Icon,
  title,
  subtitle,
  accent = "text-[#FE2C55]",
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  subtitle?: string;
  accent?: string;
}) {
  return (
    <div className="flex items-start gap-2.5 px-4 pt-4">
      <div
        className={cn(
          "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-linear-to-br from-[#FE2C55]/20 to-[#7B2FF7]/15",
          accent,
        )}
      >
        <Icon className={cn("h-[18px] w-[18px]", accent)} />
      </div>
      <div className="min-w-0 pt-0.5">
        <h2 className="text-[15px] font-extrabold tracking-tight">{title}</h2>
        {subtitle ? (
          <p className="text-[11px] leading-snug text-muted-foreground">
            {subtitle}
          </p>
        ) : null}
      </div>
    </div>
  );
}

export function RightPanel() {
  const { userId } = useAuth();
  const currentLevel = useUserStore((s) => s.currentLevel);
  const searchQuery = useUiStore((s) => s.searchQuery);
  const setSearchQuery = useUiStore((s) => s.setSearchQuery);
  const client = useStreamVideoClient();
  const { rtcReady } = useStreamStatus();

  const [liveCalls, setLiveCalls] = useState<RtcCall[]>([]);
  const [spaceCalls, setSpaceCalls] = useState<RtcCall[]>([]);

  useEffect(() => {
    if (!client || !rtcReady) return;
    let cancelled = false;

    const load = async () => {
      try {
        const [liveRes, spaceRes] = await Promise.all([
          client.queryCalls({
            filter_conditions: { type: "livestream" },
            sort: [{ field: "created_at", direction: -1 }],
            limit: 12,
          }),
          client.queryCalls({
            filter_conditions: { type: "audio_room" },
            sort: [{ field: "created_at", direction: -1 }],
            limit: 12,
          }),
        ]);
        if (cancelled) return;
        setLiveCalls(
          (liveRes.calls ?? [])
            .filter((c) => isStreamCallOnAir(c) && !isAudioRoomCall(c))
            .slice(0, 3),
        );
        setSpaceCalls(
          (spaceRes.calls ?? [])
            .filter((c) => isStreamCallOnAir(c) && isAudioRoomCall(c))
            .slice(0, 2),
        );
      } catch (err) {
        console.error("Right panel live feed:", err);
      }
    };

    const start = () => {
      if (!cancelled) void load();
    };

    if (typeof requestIdleCallback !== "undefined") {
      const idleId = requestIdleCallback(start, { timeout: 2000 });
      const interval = setInterval(load, 30_000);
      return () => {
        cancelled = true;
        cancelIdleCallback(idleId);
        clearInterval(interval);
      };
    }

    const t = setTimeout(start, 0);
    const interval = setInterval(load, 30_000);
    return () => {
      cancelled = true;
      clearTimeout(t);
      clearInterval(interval);
    };
  }, [client, rtcReady]);

  const levelLabel = useMemo(() => {
    if (!currentLevel) return null;
    const typeKey = (currentLevel.type ?? "home").toLowerCase();
    const typeLabel =
      LEVEL_TYPE_LABELS[typeKey] ??
      typeKey.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    return {
      typeKey,
      typeLabel,
      value: currentLevel.value,
      sectionTitle: `Your ${typeLabel.toLowerCase()}`,
      subtitle:
        LEVEL_SUBTITLES[typeKey] ??
        "Posts and live rooms tuned to this level",
    };
  }, [currentLevel]);

  return (
    <aside className="sticky top-0 hidden h-screen w-[360px] shrink-0 overflow-hidden xl:block">
      <ScrollArea className="h-full space-y-1 px-3 py-2">
        {/* Broadcast desk search */}
        <div className="sticky top-0 z-10 pb-3 pt-1">
          <div
            className={cn(
              "overflow-hidden rounded-2xl bg-linear-to-br from-[#FE2C55]/8 via-card to-[#7B2FF7]/8",
              panelCard,
            )}
          >
            <div className="flex items-center gap-2 px-3 py-2.5">
              <Megaphone className="h-3.5 w-3.5 text-[#FE2C55]" />
              <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                Broadcast desk
              </span>
            </div>
            <div className="flex items-center gap-2 px-3 pb-2.5">
              <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
              <input
                type="search"
                placeholder="Debates, wards, leaders…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              />
            </div>
          </div>
        </div>

        {/* Constituency / level */}
        {levelLabel && (
          <section
            className={cn(
              "mb-4 overflow-hidden bg-linear-to-br from-emerald-500/10 via-card to-card",
              panelCard,
            )}
          >
            <SectionLabel
              icon={MapPin}
              title={levelLabel.sectionTitle}
              subtitle={levelLabel.subtitle}
              accent="text-emerald-500"
            />
            <div className="px-4 pb-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-emerald-600 dark:text-emerald-400">
                    {levelLabel.typeLabel}
                  </p>
                  <p className="text-lg font-extrabold capitalize leading-tight">
                    {levelLabel.value}
                  </p>
                </div>
                <Link
                  href="/home"
                  className="flex items-center gap-0.5 rounded-full bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-700 transition-colors hover:bg-emerald-500/25 dark:text-emerald-300"
                >
                  Switch
                  <ChevronRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </section>
        )}

        {/* Live streams */}
        <section className={cn("mb-4 overflow-hidden", panelCard)}>
          <div className="flex items-center justify-between gap-2 px-4 pt-4">
            <div className="flex items-center gap-2">
              <LiveDot />
              <h2 className="text-[15px] font-extrabold tracking-tight">
                Live
              </h2>
            </div>
            {liveCalls.length > 0 && (
              <span className="rounded-full bg-[#FE2C55]/15 px-2 py-0.5 text-[10px] font-bold text-[#FE2C55]">
                {liveCalls.length} on air
              </span>
            )}
          </div>
          <p className="px-4 pb-3 text-[11px] text-muted-foreground">
            Tune in to livestreams from your network
          </p>

          <div className="space-y-2 px-3 pb-3">
            {liveCalls.length > 0 ? (
              liveCalls.map((call) => (
                <Link
                  key={call.id}
                  href={liveCallHref(call.id, call, userId)}
                  className={cn(
                    "group flex items-center gap-3 rounded-xl bg-linear-to-r from-[#FE2C55]/10 to-card/80 p-3 transition-all",
                    itemLift,
                  )}
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FE2C55]/20">
                    <Radio className="h-5 w-5 text-[#FE2C55]" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold group-hover:text-[#FE2C55]">
                      {callTitle(call)}
                    </p>
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-[#FE2C55]">
                      Live stream
                    </p>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                </Link>
              ))
            ) : (
              <div className="rounded-xl bg-muted/25 px-4 py-5 text-center">
                <Radio className="mx-auto h-8 w-8 text-muted-foreground/60" />
                <p className="mt-2 text-sm font-semibold">Nothing live</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Start a stream for your community
                </p>
                <Link href="/live?create=1" className="mt-3 inline-block">
                  <Button
                    size="sm"
                    className="rounded-full bg-[#FE2C55] font-bold hover:bg-[#FE2C55]/90"
                  >
                    Go live
                  </Button>
                </Link>
              </div>
            )}
          </div>
        </section>

        {/* Audio rooms */}
        <section className={cn("mb-4 overflow-hidden", panelCard)}>
          <div className="flex items-center justify-between gap-2 px-4 pt-4">
            <div className="flex items-center gap-2">
              <Mic2 className="h-[18px] w-[18px] text-violet-400" />
              <h2 className="text-[15px] font-extrabold tracking-tight">
                Audio
              </h2>
            </div>
            {spaceCalls.length > 0 && (
              <span className="rounded-full bg-violet-500/15 px-2 py-0.5 text-[10px] font-bold text-violet-400">
                {spaceCalls.length} on air
              </span>
            )}
          </div>
          <p className="px-4 pb-3 text-[11px] text-muted-foreground">
            Join audio rooms from your network
          </p>

          <div className="space-y-2 px-3 pb-3">
            {spaceCalls.length > 0 ? (
              spaceCalls.map((call) => (
                <Link
                  key={call.id}
                  href={`/spaces/${call.id}`}
                  className={cn(
                    "group flex items-center gap-3 rounded-xl bg-linear-to-r from-violet-500/10 to-card/80 p-3 transition-all",
                    itemLift,
                  )}
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-500/20">
                    <Mic2 className="h-5 w-5 text-violet-400" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold group-hover:text-violet-400">
                      {callTitle(call)}
                    </p>
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-violet-400">
                      Audio room
                    </p>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                </Link>
              ))
            ) : (
              <div className="rounded-xl bg-muted/25 px-4 py-5 text-center">
                <Mic2 className="mx-auto h-8 w-8 text-violet-400/70" />
                <p className="mt-2 text-sm font-semibold">No audio on air</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Host a live audio conversation
                </p>
                <Link href="/spaces" className="mt-3 inline-block">
                  <Button
                    size="sm"
                    variant="secondary"
                    className="rounded-full font-bold"
                  >
                    Audio
                  </Button>
                </Link>
              </div>
            )}
          </div>
        </section>

        {/* Political agenda */}
        <section className={cn("mb-4 overflow-hidden", panelCard)}>
          <SectionLabel
            icon={Flame}
            title="Trending now"
            subtitle="Fast-moving topics across your community"
            accent="text-amber-600 dark:text-amber-400"
          />
          <ul className="pb-1">
            {agendaItems.map((item) => {
              const style = categoryStyles[item.category];
              return (
                <li key={item.tag}>
                  <Link
                    href={`/home?trend=${encodeURIComponent(item.tag)}`}
                    className="group mx-2 block rounded-xl px-3 py-3 transition-colors hover:bg-accent/30"
                  >
                    <div className="mb-1.5 flex items-center gap-2">
                      <span
                        className={cn(
                          "rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide",
                          style.chip,
                        )}
                      >
                        {item.category}
                      </span>
                      {item.heat === "hot" && (
                        <span className="flex items-center gap-0.5 text-[10px] font-bold text-[#FE2C55]">
                          <Flame className="h-3 w-3" />
                          Hot
                        </span>
                      )}
                      {item.heat === "rising" && (
                        <span className="flex items-center gap-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                          <Sparkles className="h-3 w-3" />
                          Rising
                        </span>
                      )}
                    </div>
                    <p className="font-bold leading-snug group-hover:text-primary">
                      {item.label}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {item.posts} posts in the conversation
                    </p>
                  </Link>
                </li>
              );
            })}
          </ul>
          <Link
            href="/home"
            className="mx-3 mb-3 flex items-center justify-center gap-1 rounded-xl bg-muted/50 py-2.5 text-sm font-bold text-foreground transition-colors hover:bg-muted/80"
          >
            See more trends
            <ChevronRight className="h-4 w-4" />
          </Link>
        </section>

        {/* Voices */}
        <section className={cn("mb-4 overflow-hidden", panelCard)}>
          <SectionLabel
            icon={Users}
            title="Community spotlight"
            subtitle="People and hosts active in civic conversations"
          />
          <ul className="space-y-1 px-2 pb-2">
            {suggestedVoices.map((voice) => (
              <li key={voice.name}>
                <Link
                  href="/members"
                  className={cn(
                    "group flex items-center gap-3 rounded-xl px-2 py-2.5 transition-all hover:bg-accent/30",
                    panelCardHover,
                  )}
                >
                  <div
                    className={cn(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-linear-to-br text-xs font-extrabold text-foreground",
                      voice.accent,
                    )}
                  >
                    {voice.initials}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold">{voice.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {voice.role}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-muted/60 px-3 py-1.5 text-xs font-bold transition-colors group-hover:bg-primary/10 group-hover:text-primary">
                    Follow
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <Link href="/members" className="block px-4 pb-4">
            <Button
              variant="secondary"
              className="w-full rounded-xl font-bold"
            >
              Explore community
            </Button>
          </Link>
        </section>

        <footer className="px-2 py-5 text-center">
          <p className="text-[11px] font-semibold text-muted-foreground">
            Broadcast · Civic media for every ward
          </p>
          <p className="mt-1 text-[10px] text-muted-foreground/70">
            Debates · Live · Verified voices
          </p>
        </footer>
      </ScrollArea>
    </aside>
  );
}
