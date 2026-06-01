"use client";

import { FeedList } from "@/components/feed/feed-list";
import { FeedFloatingActions } from "@/components/feed/feed-floating-actions";
import { HomeComposeStrip } from "@/components/feed/home-compose-strip";
import { AppearancePicker } from "@/components/layout/appearance-picker";
import { useUserStore } from "@/stores/userStore";

const LEVEL_TITLES: Record<string, string> = {
  home: "National feed",
  county: "County feed",
  constituency: "Constituency feed",
  ward: "Ward feed",
};

export default function HomePage() {
  const currentLevel = useUserStore((s) => s.currentLevel);

  const feedTitle = currentLevel
    ? LEVEL_TITLES[currentLevel.type] ?? "Community feed"
    : "Community feed";

  return (
    <div className="relative min-h-screen pb-28">
      <header className="border-b border-border/40 bg-background">
        <div className="flex items-start justify-between gap-3 px-4 pt-3 pb-2">
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-bold tracking-tight">{feedTitle}</h1>
            {currentLevel && (
              <p className="mt-0.5 text-sm text-muted-foreground">
                {currentLevel.value}
              </p>
            )}
          </div>
          <AppearancePicker compact className="shrink-0 pt-1" />
        </div>
      </header>

      <HomeComposeStrip />

      <div className="mx-4 mb-1 h-px bg-gradient-to-r from-transparent via-border/50 to-transparent" />

      <FeedList variant="home" />

      <FeedFloatingActions />
    </div>
  );
}
