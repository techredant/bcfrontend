"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Bookmark, Bell } from "lucide-react";
import { useAuth } from "@/providers/auth-provider";
import { apiGet, apiPost } from "@/lib/api";
import { translatePostText, viewerLanguageTag } from "@/lib/translate-post";
import { Button } from "@/components/ui/button";

type Article = {
  _id: string;
  title: string;
  url: string;
  publishedAt?: string;
  excerpt?: string;
  sourceName?: string;
};

type Update = { _id: string; kind?: string; body?: string; at?: string };
type Related = { key: string; title: string };

type StoryDetail = {
  _id: string;
  headline: string;
  summary?: string;
  status?: string;
  locationLabel?: string;
  breaking?: boolean;
  followed?: boolean;
  saved?: boolean;
  articles?: Article[];
  sources?: { _id: string; name: string; url?: string }[];
  updates?: Update[];
  relatedTrends?: Related[];
};

export default function NewsStoryPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const { getToken } = useAuth();
  const [story, setStory] = useState<StoryDetail | null>(null);
  const [headline, setHeadline] = useState("");
  const [summary, setSummary] = useState("");
  const [original, setOriginal] = useState(true);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<"follow" | "save" | "translate" | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getToken();
      const data = await apiGet<StoryDetail>(`/api/news/stories/${id}`, token);
      setStory(data);
      setHeadline(data.headline);
      setSummary(data.summary ?? "");
      setOriginal(true);
    } catch (err) {
      console.error(err);
      setStory(null);
    } finally {
      setLoading(false);
    }
  }, [getToken, id]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggle = async (kind: "follow" | "save") => {
    if (!story) return;
    setBusy(kind);
    try {
      const token = await getToken();
      const path =
        kind === "follow"
          ? `/api/news/stories/${story._id}/follow`
          : `/api/news/stories/${story._id}/save`;
      const result = await apiPost<{ followed?: boolean; saved?: boolean }>(path, {}, token);
      setStory((prev) =>
        prev
          ? {
              ...prev,
              followed: kind === "follow" ? Boolean(result.followed) : prev.followed,
              saved: kind === "save" ? Boolean(result.saved) : prev.saved,
            }
          : prev,
      );
    } finally {
      setBusy(null);
    }
  };

  const toggleTranslation = async () => {
    if (!story) return;
    if (!original) {
      setHeadline(story.headline);
      setSummary(story.summary ?? "");
      setOriginal(true);
      return;
    }
    setBusy("translate");
    try {
      const target = viewerLanguageTag();
      const [head, body] = await Promise.all([
        translatePostText(story.headline, target),
        story.summary ? translatePostText(story.summary, target) : Promise.resolve(null),
      ]);
      if (head.translated) setHeadline(head.text);
      if (body?.translated) setSummary(body.text);
      setOriginal(false);
    } finally {
      setBusy(null);
    }
  };

  if (loading) {
    return <p className="p-8 text-sm text-muted-foreground">Loading story…</p>;
  }
  if (!story) {
    return <p className="p-8 text-sm text-muted-foreground">Story not found.</p>;
  }

  return (
    <>
      <header className="sticky top-0 z-20 flex items-center gap-2 border-b border-border bg-background/80 px-3 py-3 backdrop-blur-md">
        <Link href="/news" className="rounded-full p-2 hover:bg-muted" aria-label="Back to news">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <h1 className="text-lg font-bold">Story</h1>
      </header>
      <article className="space-y-5 p-4">
        {story.breaking ? (
          <p className="text-xs font-bold uppercase tracking-wide text-red-600">Breaking</p>
        ) : null}
        <h2 className="text-2xl font-bold leading-tight">{headline}</h2>
        <p className="text-xs capitalize text-muted-foreground">
          {(story.status || "").replace(/_/g, " ")}
          {story.locationLabel ? ` · ${story.locationLabel}` : ""}
        </p>
        {summary ? <p className="text-sm leading-relaxed">{summary}</p> : null}
        <button
          type="button"
          onClick={() => void toggleTranslation()}
          className="text-xs font-semibold text-primary"
          disabled={busy === "translate"}
        >
          {busy === "translate" ? "Translating…" : original ? "Translate" : "Show original"}
        </button>
        <div className="flex gap-2">
          <Button
            type="button"
            variant={story.followed ? "default" : "outline"}
            size="sm"
            disabled={busy === "follow"}
            onClick={() => void toggle("follow")}
          >
            <Bell className="h-4 w-4" />
            {story.followed ? "Following" : "Follow"}
          </Button>
          <Button
            type="button"
            variant={story.saved ? "default" : "outline"}
            size="sm"
            disabled={busy === "save"}
            onClick={() => void toggle("save")}
          >
            <Bookmark className="h-4 w-4" />
            {story.saved ? "Saved" : "Save"}
          </Button>
        </div>

        {story.updates && story.updates.length > 0 ? (
          <section>
            <h3 className="text-sm font-bold">Latest updates</h3>
            <ul className="mt-2 space-y-2">
              {story.updates.map((update) => (
                <li key={update._id} className="rounded-xl bg-muted/40 p-3 text-sm">
                  {update.kind ? (
                    <p className="text-[11px] font-bold uppercase text-muted-foreground">{update.kind}</p>
                  ) : null}
                  <p>{update.body}</p>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {story.articles && story.articles.length > 0 ? (
          <section>
            <h3 className="text-sm font-bold">Publisher coverage</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Matching headlines are not mutual confirmation. Open the original report.
            </p>
            <ul className="mt-2 space-y-2">
              {story.articles.map((article) => (
                <li key={article._id}>
                  <a
                    href={article.url}
                    target="_blank"
                    rel="noreferrer"
                    className="block rounded-xl border border-border p-3 hover:bg-accent/30"
                  >
                    <p className="text-sm font-semibold">{article.title}</p>
                    <p className="text-xs text-muted-foreground">{article.sourceName}</p>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {story.relatedTrends && story.relatedTrends.length > 0 ? (
          <section>
            <h3 className="text-sm font-bold">Related conversations</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Discussions about this topic, not the news story itself.
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {story.relatedTrends.map((trend) => (
                <Link
                  key={trend.key}
                  href={`/trends/${encodeURIComponent(trend.key)}`}
                  className="rounded-full bg-muted px-3 py-1 text-xs font-semibold"
                >
                  {trend.title}
                </Link>
              ))}
            </div>
          </section>
        ) : null}
      </article>
    </>
  );
}
