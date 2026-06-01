"use client";

import { useEffect, useRef, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { useFeed } from "@/hooks/useFeed";
import { PostCard } from "@/components/feed/post-card";
import { SponsoredAdCard } from "@/components/ads/sponsored-ad-card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { fetchAdsForFeed } from "@/lib/ads-api";
import { mergeFeedWithAds } from "@/lib/merge-feed-ads";
import type { FeedItem } from "@/types/ads";
import { isSponsoredAd } from "@/types/ads";
import { useUserStore } from "@/stores/userStore";
import { useFeedPresenceSync } from "@/hooks/use-feed-presence-sync";

type FeedListProps = {
  variant?: "default" | "home";
};

export function FeedList({ variant = "default" }: FeedListProps) {
  const { posts, loadingPosts, loadingMore, hasMorePosts, loadMore } =
    useFeed();
  const { userId } = useAuth();
  const currentLevel = useUserStore((s) => s.currentLevel);
  const [feedItems, setFeedItems] = useState<FeedItem[]>([]);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const isHome = variant === "home";

  useFeedPresenceSync(posts);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { ads, feedAdInterval } = await fetchAdsForFeed({
          viewerClerkId: userId ?? undefined,
          levelType: currentLevel?.type,
          levelValue: currentLevel?.value,
        });
        if (!cancelled) {
          setFeedItems(
            mergeFeedWithAds(posts as FeedItem[], ads, feedAdInterval || 6),
          );
        }
      } catch {
        if (!cancelled) setFeedItems(posts as FeedItem[]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [posts, userId, currentLevel?.type, currentLevel?.value]);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) void loadMore();
      },
      { rootMargin: "200px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [loadMore, hasMorePosts]);

  if (loadingPosts && posts.length === 0) {
    return (
      <div className={cn("px-2", isHome && "space-y-1")}>
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="flex gap-2.5 rounded-xl px-3 py-2.5"
          >
            <Skeleton className="h-11 w-11 shrink-0 rounded-full" />
            <div className="flex-1 space-y-2.5 pt-1">
              <Skeleton className="h-3.5 w-28 rounded-full" />
              <Skeleton className="h-4 w-full rounded-lg" />
              <Skeleton className="h-4 w-[85%] rounded-lg" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (!loadingPosts && posts.length === 0) {
    return (
      <div className="mx-4 my-16 rounded-3xl bg-muted/30 px-6 py-12 text-center">
        <p className="text-lg font-semibold text-foreground">Quiet for now</p>
        <p className="mt-2 text-sm text-muted-foreground">
          Start the conversation — your community feed is waiting for the first
          post.
        </p>
      </div>
    );
  }

  return (
    <div className={cn(isHome && "pb-8")}>
      {feedItems.map((item) => {
        const key = item._feedKey || item._id || String(Math.random());
        if (isSponsoredAd(item)) {
          return (
            <SponsoredAdCard
              key={key}
              ad={item as Parameters<typeof SponsoredAdCard>[0]["ad"]}
              levelType={currentLevel?.type}
              levelValue={currentLevel?.value}
            />
          );
        }
        return (
          <PostCard
            key={key}
            post={item as Parameters<typeof PostCard>[0]["post"]}
            variant={variant}
            allPosts={posts}
          />
        );
      })}
      {loadingMore && (
        <div className="py-8 text-center">
          <div className="mx-auto h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </div>
      )}
      <div ref={sentinelRef} className="h-6" />
    </div>
  );
}
