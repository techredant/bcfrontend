"use client";

import Link from "next/link";
import { Search, TrendingUp, Users, Radio } from "lucide-react";
import { useUserStore } from "@/stores/userStore";
import { useUiStore } from "@/stores/uiStore";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";

const trendingTopics = [
  { tag: "#CountyBudget2026", posts: "2.4K" },
  { tag: "#WardDevelopment", posts: "1.8K" },
  { tag: "#LiveTownHall", posts: "956" },
  { tag: "#VerifiedVoices", posts: "712" },
];

export function RightPanel() {
  const currentLevel = useUserStore((s) => s.currentLevel);
  const searchQuery = useUiStore((s) => s.searchQuery);
  const setSearchQuery = useUiStore((s) => s.setSearchQuery);

  return (
    <aside className="sticky top-0 hidden h-screen w-[350px] shrink-0 overflow-hidden xl:block">
      <ScrollArea className="h-full px-4 py-2">
        <div className="sticky top-0 z-10 bg-background/80 pb-3 pt-1 backdrop-blur-md">
          <div className="flex items-center gap-2 rounded-full bg-muted px-4 py-3">
            <Search className="h-4 w-4 text-muted-foreground" />
            <input
              type="search"
              placeholder="Search Broadcast"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
          </div>
        </div>

        {currentLevel && (
          <section className="mb-4 overflow-hidden rounded-2xl border border-border bg-card">
            <div className="border-b border-border px-4 py-3">
              <h2 className="text-xl font-bold">Your level</h2>
            </div>
            <div className="px-4 py-3">
              <p className="text-sm capitalize text-muted-foreground">
                {currentLevel.type}
              </p>
              <p className="font-semibold">{currentLevel.value}</p>
              <Link href="/explore">
                <Button variant="ghost" size="sm" className="mt-2 px-0">
                  Switch level
                </Button>
              </Link>
            </div>
          </section>
        )}

        <section className="mb-4 overflow-hidden rounded-2xl border border-border bg-card">
          <div className="flex items-center gap-2 border-b border-border px-4 py-3">
            <TrendingUp className="h-5 w-5 text-primary" />
            <h2 className="text-xl font-bold">Trends for you</h2>
          </div>
          <ul>
            {trendingTopics.map((t, i) => (
              <li key={t.tag}>
                <Link
                  href={`/explore?trend=${encodeURIComponent(t.tag)}`}
                  className="block px-4 py-3 transition-colors hover:bg-accent/50"
                >
                  <p className="text-xs text-muted-foreground">
                    {i + 1} · Trending
                  </p>
                  <p className="font-bold">{t.tag}</p>
                  <p className="text-xs text-muted-foreground">{t.posts} posts</p>
                </Link>
              </li>
            ))}
          </ul>
          <Link
            href="/explore"
            className="block px-4 py-3 text-sm text-primary hover:bg-accent/50"
          >
            Show more
          </Link>
        </section>

        <section className="mb-4 overflow-hidden rounded-2xl border border-border bg-card">
          <div className="flex items-center gap-2 border-b border-border px-4 py-3">
            <Radio className="h-5 w-5 text-red-500" />
            <h2 className="text-xl font-bold">Live now</h2>
          </div>
          <div className="space-y-2 px-4 py-3">
            <p className="text-sm text-muted-foreground">
              Join livestreams from your community — synced with mobile via Stream Video.
            </p>
            <Link href="/live">
              <Button variant="secondary" className="w-full">
                Browse live
              </Button>
            </Link>
          </div>
        </section>

        <section className="overflow-hidden rounded-2xl border border-border bg-card">
          <div className="flex items-center gap-2 border-b border-border px-4 py-3">
            <Users className="h-5 w-5" />
            <h2 className="text-xl font-bold">Who to follow</h2>
          </div>
          <p className="px-4 py-3 text-sm text-muted-foreground">
            Discover verified voices in your ward and constituency.
          </p>
          <Link href="/search">
            <Button variant="outline" className="mx-4 mb-4 w-[calc(100%-2rem)]">
              Find people
            </Button>
          </Link>
        </section>

        <footer className="py-6 text-xs text-muted-foreground">
          <p>© Broadcast · Stream.io · Clerk</p>
        </footer>
      </ScrollArea>
    </aside>
  );
}
