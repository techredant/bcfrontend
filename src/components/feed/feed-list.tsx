"use client";

import { useEffect, useRef } from "react";
import { useFeed } from "@/hooks/useFeed";
import { PostCard } from "@/components/feed/post-card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

type FeedListProps = {
  variant?: "default" | "home";
};

export function FeedList({ variant = "default" }: FeedListProps) {
  const { posts, loadingPosts, loadingMore, hasMorePosts, loadMore } =
    useFeed();
  const sentinelRef = useRef<HTMLDivElement>(null);
  const isHome = variant === "home";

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
            className="flex gap-3 rounded-2xl px-3 py-4"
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
    <div className={cn(isHome && "space-y-0.5 px-1 pb-8")}>
      {posts.map((post) => (
        <PostCard key={post._id} post={post} variant={variant} />
      ))}
      {loadingMore && (
        <div className="py-8 text-center">
          <div className="mx-auto h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </div>
      )}
      <div ref={sentinelRef} className="h-6" />
    </div>
  );
}
