"use client";

import { FeedList } from "@/components/feed/feed-list";
import { HomeComposeStrip } from "@/components/feed/home-compose-strip";
import { LevelSwitcher } from "@/components/feed/level-switcher";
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
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 bg-background/90 backdrop-blur-xl">
        <div className="px-4 pt-3 pb-1">
          <p className="text-xs font-medium uppercase tracking-widest text-primary">
            Broadcast
          </p>
          <h1 className="text-xl font-bold tracking-tight">{feedTitle}</h1>
          {currentLevel && (
            <p className="mt-0.5 text-sm text-muted-foreground">
              {currentLevel.value}
            </p>
          )}
        </div>
        <LevelSwitcher variant="tabs" />
      </header>

      <HomeComposeStrip />

      <div className="mx-4 mb-2 h-px bg-gradient-to-r from-transparent via-border/50 to-transparent" />

      <FeedList variant="home" />
    </div>
  );
}
