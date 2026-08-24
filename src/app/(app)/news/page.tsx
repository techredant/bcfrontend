"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Newspaper } from "lucide-react";
import { useAuth } from "@/providers/auth-provider";
import { apiGet } from "@/lib/api";
import { useUserStore } from "@/stores/userStore";
import { PostCard } from "@/components/feed/post-card";
import { Skeleton } from "@/components/ui/skeleton";
import type { Post } from "@/types/post";

function isNewsPost(post: Post) {
  const accountType =
    (post.user as { accountType?: string } | undefined)?.accountType ??
    (post.accountType as string | undefined);
  return Boolean(accountType && accountType !== "Personal Account");
}

export default function NewsPage() {
  const { getToken, userId } = useAuth();
  const userDetails = useUserStore((s) => s.userDetails);
  const viewerId = userDetails?.clerkId ?? userId ?? null;
  const currentLevel = useUserStore((s) => s.currentLevel);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);

  const levelLabel = useMemo(() => {
    if (!currentLevel?.value || currentLevel.value.toLowerCase() === "home") {
      return "National";
    }
    return currentLevel.value;
  }, [currentLevel?.value]);

  const load = useCallback(async () => {
    if (!currentLevel?.type || !currentLevel?.value) {
      setPosts([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const token = await getToken();
      const params = new URLSearchParams({
        levelType: currentLevel.type,
        levelValue: currentLevel.value,
        page: "1",
        limit: "30",
      });
      if (viewerId) params.set("viewerId", viewerId);
      const data = await apiGet<Post[]>(`/api/posts?${params.toString()}`, token);
      setPosts((Array.isArray(data) ? data : []).filter(isNewsPost));
    } catch (err) {
      console.error("News fetch error:", err);
      setPosts([]);
    } finally {
      setLoading(false);
    }
  }, [currentLevel?.type, currentLevel?.value, getToken, viewerId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-border bg-background/80 backdrop-blur-md">
        <div className="flex items-center gap-3 px-4 py-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Newspaper className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-xl font-bold">News</h1>
            <p className="text-sm text-muted-foreground">
              Updates from organizations, media, and public offices in {levelLabel}
            </p>
          </div>
        </div>
      </header>

      {loading ? (
        <div className="space-y-4 p-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="space-y-3 rounded-2xl p-3">
              <div className="flex items-center gap-3">
                <Skeleton className="h-11 w-11 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3.5 w-32 rounded-full" />
                  <Skeleton className="h-3 w-24 rounded-full" />
                </div>
              </div>
              <Skeleton className="h-20 w-full rounded-xl" />
            </div>
          ))}
        </div>
      ) : posts.length === 0 ? (
        <div className="mx-4 my-16 rounded-3xl bg-muted/30 px-6 py-12 text-center">
          <Newspaper className="mx-auto h-10 w-10 text-muted-foreground/70" />
          <p className="mt-3 text-lg font-semibold">No news for this level yet</p>
          <p className="mt-2 text-sm text-muted-foreground">
            News appears here from non-personal accounts such as organizations,
            media, and public offices.
          </p>
        </div>
      ) : (
        posts.map((post) => (
          <PostCard key={post._id} post={post} allPosts={posts} />
        ))
      )}
    </>
  );
}
