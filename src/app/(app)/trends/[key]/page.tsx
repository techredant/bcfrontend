"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { apiGet } from "@/lib/api";
import { normalizePost } from "@/lib/normalize-post";
import { useAuth } from "@/providers/auth-provider";
import { useUiStore } from "@/stores/uiStore";
import { PostCard } from "@/components/feed/post-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import {
  PERSPECTIVES,
  TREND_SORTS,
  type TrendDetailRow,
} from "@/lib/trends";
import type { Post } from "@/types/post";

type DetailResponse = {
  trend?: TrendDetailRow;
  posts?: Post[];
  forYouFallback?: boolean;
};

export default function TrendDetailPage() {
  const params = useParams<{ key: string }>();
  const key = decodeURIComponent(params.key ?? "");
  const { getToken } = useAuth();
  const openCompose = useUiStore((s) => s.openCompose);
  const [sort, setSort] = useState("latest");
  const [perspective, setPerspective] = useState("");
  const [trend, setTrend] = useState<TrendDetailRow | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [fallback, setFallback] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!key) return;
    setLoading(true);
    try {
      const token = await getToken();
      const params = new URLSearchParams({ sort });
      if (perspective) params.set("perspective", perspective);
      const data = await apiGet<DetailResponse>(
        `/api/trends/${encodeURIComponent(key)}?${params.toString()}`,
        token,
      );
      setTrend(data.trend ?? null);
      setPosts(
        (data.posts ?? [])
          .filter((post) => !post.groupId)
          .map((post) => normalizePost(post)),
      );
      setFallback(Boolean(data.forYouFallback));
    } catch (err) {
      console.error(err);
      setTrend(null);
      setPosts([]);
    } finally {
      setLoading(false);
    }
  }, [getToken, key, perspective, sort]);

  useEffect(() => {
    void load();
  }, [load]);

  const counts = trend?.perspectives?.counts ?? {};
  const totalPerspective = PERSPECTIVES.reduce((sum, name) => sum + Number(counts[name] || 0), 0);
  const showPerspectives = totalPerspective >= 8;

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-border bg-background/80 backdrop-blur-md">
        <div className="flex items-center gap-2 px-3 py-3">
          <Link href="/trends" className="rounded-full p-2 hover:bg-muted" aria-label="Back to trends">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div className="min-w-0">
            <h1 className="truncate text-lg font-bold">{trend?.title || "Conversation"}</h1>
            <p className="text-xs text-muted-foreground">
              {trend?.authorCount ?? 0} people
              {trend?.place ? ` · ${trend.place}` : ""}
            </p>
          </div>
        </div>
      </header>

      {loading && !trend ? (
        <div className="space-y-3 p-4">
          <Skeleton className="h-24 w-full rounded-2xl" />
          <Skeleton className="h-40 w-full rounded-2xl" />
        </div>
      ) : !trend ? (
        <p className="p-8 text-center text-sm text-muted-foreground">This conversation is no longer trending.</p>
      ) : (
        <div className="space-y-4 p-4">
          {trend.overview ? (
            <section className="rounded-2xl border border-border bg-card p-4">
              <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                Summary of posts
              </p>
              <p className="mt-1 text-sm leading-relaxed">{trend.overview}</p>
              <p className="mt-2 text-xs text-muted-foreground">
                This is a summary of what people are posting, not confirmed news.
              </p>
            </section>
          ) : null}

          {trend.excerpt ? (
            <section className="rounded-2xl bg-muted/40 p-4">
              <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                Why it is trending
              </p>
              <p className="mt-1 text-sm">{trend.excerpt}</p>
            </section>
          ) : null}

          {Array.isArray(trend.timeline) && trend.timeline.length > 0 ? (
            <section>
              <h2 className="mb-2 text-sm font-bold">Timeline</h2>
              <ul className="space-y-2">
                {trend.timeline.map((event, index) => (
                  <li key={`${event.postId ?? index}`} className="text-sm">
                    {event.postId ? (
                      <a href={`#post-${event.postId}`} className="font-medium hover:underline">
                        {event.label || event.title || "Update"}
                      </a>
                    ) : (
                      <span>{event.label || event.title || "Update"}</span>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {showPerspectives ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setPerspective("")}
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-semibold",
                  perspective === "" ? "bg-primary text-primary-foreground" : "bg-muted",
                )}
              >
                All views
              </button>
              {PERSPECTIVES.map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => setPerspective(name)}
                  className={cn(
                    "rounded-full px-3 py-1 text-xs font-semibold capitalize",
                    perspective === name ? "bg-primary text-primary-foreground" : "bg-muted",
                  )}
                >
                  {name} {counts[name] ? `(${counts[name]})` : ""}
                </button>
              ))}
            </div>
          ) : null}

          <div className="flex gap-2 overflow-x-auto">
            {TREND_SORTS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSort(item.id)}
                className={cn(
                  "shrink-0 rounded-full px-3 py-1 text-xs font-semibold",
                  sort === item.id ? "bg-foreground text-background" : "bg-muted",
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
          {fallback ? (
            <p className="text-xs text-muted-foreground">
              No posts from people you follow yet. Showing the latest in this conversation.
            </p>
          ) : null}

          {trend.related && trend.related.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {trend.related.map((item) => (
                <Link
                  key={item.key}
                  href={`/trends/${encodeURIComponent(item.key)}`}
                  className="rounded-full bg-muted px-3 py-1 text-xs font-semibold"
                >
                  {item.title}
                </Link>
              ))}
            </div>
          ) : null}

          <Button
            type="button"
            className="rounded-full"
            onClick={() => openCompose(`#${trend.title} `)}
          >
            Join the conversation
          </Button>
        </div>
      )}

      <div>
        {posts.map((post) => (
          <div key={post._id} id={`post-${post._id}`}>
            <PostCard post={post} allPosts={posts} />
          </div>
        ))}
      </div>
    </>
  );
}
