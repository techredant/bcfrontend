"use client";

import { useEffect, useRef } from "react";
import { useFeed } from "@/hooks/useFeed";
import { PostCard } from "@/components/feed/post-card";
import { Skeleton } from "@/components/ui/skeleton";

export function FeedList() {
  const { posts, loadingPosts, loadingMore, hasMorePosts, loadMore } =
    useFeed();
  const sentinelRef = useRef<HTMLDivElement>(null);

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
      <div className="divide-y divide-border">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex gap-3 px-4 py-4">
            <Skeleton className="h-10 w-10 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (!loadingPosts && posts.length === 0) {
    return (
      <div className="px-4 py-16 text-center text-muted-foreground">
        <p className="text-lg font-semibold text-foreground">No posts yet</p>
        <p className="mt-1 text-sm">Be the first to share in this level.</p>
      </div>
    );
  }

  return (
    <div>
      {posts.map((post) => (
        <PostCard key={post._id} post={post} />
      ))}
      {loadingMore && (
        <div className="px-4 py-6 text-center text-sm text-muted-foreground">
          Loading more…
        </div>
      )}
      <div ref={sentinelRef} className="h-4" />
    </div>
  );
}
