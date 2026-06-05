"use client";

import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/providers/auth-provider";
import { useFeed } from "@/hooks/useFeed";
import { PostCard } from "@/components/feed/post-card";
import { SponsoredAdCard } from "@/components/ads/sponsored-ad-card";
import { FeedPostSkeletonList } from "@/components/feed/feed-post-skeleton";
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
    if (posts.length === 0) {
      setFeedItems([]);
      return;
    }

    setFeedItems(posts as FeedItem[]);

    let cancelled = false;
    void (async () => {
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
        /* keep posts-only list */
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
    return <FeedPostSkeletonList className={cn(isHome && "space-y-1")} />;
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
