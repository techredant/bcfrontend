"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Newspaper, Search } from "lucide-react";
import { useAuth } from "@/providers/auth-provider";
import { apiGet } from "@/lib/api";
import { Skeleton } from "@/components/ui/skeleton";
import { translatePostText, viewerLanguageTag } from "@/lib/translate-post";
import { cn } from "@/lib/utils";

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
  saved?: boolean;
  breaking?: boolean;
};

type FeedResponse = {
  stories: NewsStory[];
  nextCursor?: string | null;
  hasMore?: boolean;
};

const TABS = [
  { id: "forYou", label: "For You" },
  { id: "breaking", label: "Breaking" },
  { id: "following", label: "Following" },
  { id: "country", label: "My Country" },
  { id: "area", label: "My Area" },
  { id: "east", label: "East Africa" },
  { id: "africa", label: "Africa" },
  { id: "trending", label: "Trending" },
  { id: "saved", label: "Saved" },
] as const;

function statusLabel(status: string) {
  return status.replace(/_/g, " ");
}

function StoryCard({ story }: { story: NewsStory }) {
  const [headline, setHeadline] = useState(story.headline);
  const [summary, setSummary] = useState(story.summary ?? "");
  const [showingOriginal, setShowingOriginal] = useState(true);
  const [canTranslate, setCanTranslate] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setHeadline(story.headline);
    setSummary(story.summary ?? "");
    setShowingOriginal(true);
    setCanTranslate(false);
  }, [story._id, story.headline, story.summary]);

  const toggleTranslation = async () => {
    if (!showingOriginal) {
      setHeadline(story.headline);
      setSummary(story.summary ?? "");
      setShowingOriginal(true);
      return;
    }
    setBusy(true);
    try {
      const target = viewerLanguageTag();
      const [head, body] = await Promise.all([
        translatePostText(story.headline, target),
        story.summary ? translatePostText(story.summary, target) : Promise.resolve(null),
      ]);
      if (head.translated || body?.translated) {
        if (head.translated) setHeadline(head.text);
        if (body?.translated) setSummary(body.text);
        setCanTranslate(true);
        setShowingOriginal(false);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className="rounded-2xl border border-border bg-card p-4">
      <p className="text-xs font-bold uppercase tracking-wide text-primary">
        {story.breaking || story.alertLevel === "critical"
          ? "Breaking"
          : story.categorySlugs?.[0]?.replace(/_/g, " ") || "News"}
      </p>
      <Link href={`/news/${story._id}`} className="mt-1 block text-lg font-bold hover:underline">
        {headline}
      </Link>
      <p className="mt-1 text-xs font-medium capitalize text-muted-foreground">
        {statusLabel(story.status)}
        {story.locationLabel ? ` · ${story.locationLabel}` : ""}
        {` · ${story.sourceCount ?? 0} sources`}
      </p>
      {summary ? <p className="mt-2 text-sm leading-relaxed">{summary}</p> : null}
      <button
        type="button"
        disabled={busy}
        onClick={() => void toggleTranslation()}
        className="mt-2 text-xs font-semibold text-primary disabled:opacity-50"
      >
        {busy ? "Translating…" : showingOriginal ? "Translate" : "Show original"}
        {!canTranslate && !showingOriginal ? "" : ""}
      </button>
    </article>
  );
}

export default function NewsPage() {
  const { getToken } = useAuth();
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("forYou");
  const [query, setQuery] = useState("");
  const [stories, setStories] = useState<NewsStory[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const load = useCallback(
    async (nextCursor?: string | null) => {
      const appending = Boolean(nextCursor);
      if (appending) setLoadingMore(true);
      else setLoading(true);
      try {
        const token = await getToken();
        const params = new URLSearchParams({ tab, limit: "20" });
        if (query.trim()) params.set("q", query.trim());
        if (nextCursor) params.set("cursor", nextCursor);
        const data = await apiGet<FeedResponse>(`/api/news/feed?${params.toString()}`, token);
        const list = Array.isArray(data?.stories) ? data.stories : [];
        setStories((prev) => (appending ? [...prev, ...list] : list));
        setCursor(data?.nextCursor ?? null);
        setHasMore(Boolean(data?.hasMore && data.nextCursor));
      } catch (err) {
        console.error("News feed:", err);
        if (!appending) setStories([]);
        setHasMore(false);
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [getToken, query, tab],
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      void load(null);
    }, query ? 300 : 0);
    return () => clearTimeout(timer);
  }, [load, query]);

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
              Clustered stories from independent sources
            </p>
          </div>
        </div>
        <div className="px-4 pb-2">
          <div className="flex items-center gap-2 rounded-full bg-muted px-4 py-2.5">
            <Search className="h-4 w-4 text-muted-foreground" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search headlines"
              className="w-full bg-transparent text-sm outline-none"
            />
          </div>
        </div>
        <nav className="flex overflow-x-auto">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={cn(
                "shrink-0 border-b-2 px-3 py-3 text-sm font-bold",
                tab === item.id
                  ? "border-primary text-foreground"
                  : "border-transparent text-muted-foreground",
              )}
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
            <StoryCard key={story._id} story={story} />
          ))}
          {hasMore ? (
            <button
              type="button"
              disabled={loadingMore}
              onClick={() => void load(cursor)}
              className="w-full rounded-full border border-border py-2 text-sm font-semibold"
            >
              {loadingMore ? "Loading…" : "More stories"}
            </button>
          ) : null}
        </div>
      )}
    </>
  );
}
