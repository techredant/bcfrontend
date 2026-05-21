"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@clerk/nextjs";
import { apiGet } from "@/lib/api";
import { useUserStore } from "@/stores/userStore";
import type { Post } from "@/types/post";

export default function MediaPage() {
  const { getToken } = useAuth();
  const currentLevel = useUserStore((s) => s.currentLevel);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getToken();
      const params = new URLSearchParams({ page: "1", limit: "30" });
      if (currentLevel?.type) params.set("levelType", currentLevel.type);
      if (currentLevel?.value) params.set("levelValue", currentLevel.value);
      const data = await apiGet<Post[]>(
        `/api/posts/media?${params.toString()}`,
        token,
      );
      setPosts(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
      setPosts([]);
    } finally {
      setLoading(false);
    }
  }, [getToken, currentLevel?.type, currentLevel?.value]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-border bg-background/80 backdrop-blur-md">
        <h1 className="px-4 py-3 text-xl font-bold">Media</h1>
        <p className="px-4 pb-3 text-sm text-muted-foreground">
          Photos and videos from your feed level
        </p>
      </header>
      {loading ? (
        <p className="p-8 text-center text-muted-foreground">Loading media…</p>
      ) : posts.length === 0 ? (
        <p className="p-8 text-center text-muted-foreground">
          No media posts in this level yet.
        </p>
      ) : (
        <div className="grid grid-cols-3 gap-0.5 sm:grid-cols-4">
          {posts.map((post) => {
            const url = post.media?.[0];
            if (!url) return null;
            return (
              <Link
                key={post._id}
                href="/home"
                className="relative aspect-square overflow-hidden bg-muted"
              >
                <img src={url} alt="" className="h-full w-full object-cover" />
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
