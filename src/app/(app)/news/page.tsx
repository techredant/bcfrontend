"use client";

import { useCallback, useEffect, useState } from "react";
import { Newspaper } from "lucide-react";
import { useAuth } from "@/providers/auth-provider";
import { apiGet, apiPost } from "@/lib/api";
import { Skeleton } from "@/components/ui/skeleton";

type NewsStory = {
  _id: string;
  headline: string;
  status: string;
  categorySlugs?: string[];
  locationLabel?: string;
  sourceCount?: number;
  alertLevel?: string;
  summary?: string;
  updatedAt?: string;
  followed?: boolean;
};

type FeedResponse = {
  stories: NewsStory[];
  nextCursor?: string | null;
  hasMore?: boolean;
};

const TABS = [
  { id: "forYou", label: "For You" },
  { id: "following", label: "Following" },
  { id: "global", label: "Global" },
  { id: "country", label: "My Country" },
  { id: "area", label: "My Area" },
  { id: "trending", label: "Trending" },
] as const;

function statusLabel(status: string) {
  return status.replace(/_/g, " ");
}

export default function NewsPage() {
  const { getToken } = useAuth();
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("forYou");
  const [stories, setStories] = useState<NewsStory[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getToken();
      const data = await apiGet<FeedResponse>(`/api/news/feed?tab=${tab}&limit=30`, token);
      setStories(Array.isArray(data?.stories) ? data.stories : []);
    } catch (err) {
      console.error("News feed:", err);
      setStories([]);
    } finally {
      setLoading(false);
    }
  }, [getToken, tab]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <>
      <header className="sticky top-0 z-20 bg-background/80 backdrop-blur-md">
        <div className="flex items-center gap-3 px-4 py-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Newspaper className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-xl font-bold">News</h1>
            <p className="text-sm text-muted-foreground">
              Clustered stories from independent sources — not ranked by likes
            </p>
          </div>
        </div>
        <nav className="flex overflow-x-auto">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex-1 whitespace-nowrap border-b-2 px-3 py-3 text-sm font-bold ${
                tab === item.id
                  ? "border-primary text-foreground"
                  : "border-transparent text-muted-foreground"
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </header>

      {loading ? (
        <div className="space-y-4 p-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-32 w-full rounded-2xl" />
          ))}
        </div>
      ) : stories.length === 0 ? (
        <p className="p-8 text-center text-sm text-muted-foreground">
          No stories in this feed yet.
        </p>
      ) : (
        <div className="space-y-3 p-4">
          {stories.map((story) => (
            <article
              key={story._id}
              className="rounded-2xl border border-border bg-card p-4"
            >
              <p className="text-xs font-bold uppercase tracking-wide text-primary">
                {story.alertLevel === "critical"
                  ? "Critical"
                  : story.categorySlugs?.[0]?.replace(/_/g, " ") || "News"}
              </p>
              <h2 className="mt-1 text-lg font-bold">{story.headline}</h2>
              <p className="mt-1 text-xs font-medium capitalize text-muted-foreground">
                {statusLabel(story.status)}
                {story.locationLabel ? ` · ${story.locationLabel}` : ""}
                {` · ${story.sourceCount ?? 0} sources`}
              </p>
              {story.summary ? (
                <p className="mt-2 text-sm leading-relaxed">{story.summary}</p>
              ) : null}
              <button
                type="button"
                className="mt-3 text-sm font-semibold text-primary"
                onClick={() => {
                  void (async () => {
                    const token = await getToken();
                    await apiPost(`/api/news/stories/${story._id}/follow`, {}, token);
                    void load();
                  })();
                }}
              >
                {story.followed ? "Following" : "Follow story"}
              </button>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
