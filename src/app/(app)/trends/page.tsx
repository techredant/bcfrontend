"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Flame, Search, TrendingUp } from "lucide-react";
import { apiGet } from "@/lib/api";
import { useAuth } from "@/providers/auth-provider";
import { useUserStore } from "@/stores/userStore";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import {
  TREND_FILTERS,
  trendStatusLabel,
  type TrendListResponse,
  type TrendSummary,
} from "@/lib/trends";

function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return null;
  const max = Math.max(...values, 1);
  const width = 72;
  const height = 24;
  const step = width / (values.length - 1);
  const points = values
    .map((value, index) => {
      const x = index * step;
      const y = height - (value / max) * (height - 2) - 1;
      return `${x},${y}`;
    })
    .join(" ");
  return (
    <svg width={width} height={height} aria-hidden className="text-primary">
      <polyline fill="none" stroke="currentColor" strokeWidth="1.5" points={points} />
    </svg>
  );
}

function TrendCard({ trend }: { trend: TrendSummary }) {
  const status = trendStatusLabel(trend.status);
  return (
    <Link
      href={`/trends/${encodeURIComponent(trend.key)}`}
      className="block rounded-2xl border border-border bg-card p-4 transition-colors hover:bg-accent/30"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
              {trend.category || "Topic"}
            </span>
            {status ? (
              <span className="text-[10px] font-bold uppercase text-emerald-600 dark:text-emerald-400">
                {status}
              </span>
            ) : null}
          </div>
          <h2 className="text-base font-bold leading-snug">{trend.title}</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {trend.authorCount ?? 0} people
            {trend.place ? ` · ${trend.place}` : ""}
            {typeof trend.growth === "number" ? ` · ${Math.round(trend.growth)}%` : ""}
            {trend.languages?.length ? ` · ${trend.languages.slice(0, 3).join(", ")}` : ""}
          </p>
        </div>
        {trend.hourly && trend.hourly.length >= 2 ? <Sparkline values={trend.hourly} /> : null}
      </div>
      {trend.excerpt ? (
        <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{trend.excerpt}</p>
      ) : null}
    </Link>
  );
}

export default function TrendsPage() {
  const { getToken } = useAuth();
  const searchParams = useSearchParams();
  const country = useUserStore((s) => s.userDetails?.country);
  const [filter, setFilter] = useState<(typeof TREND_FILTERS)[number]["id"]>("foryou");
  const [query, setQuery] = useState(() => searchParams.get("q") ?? "");
  const [category, setCategory] = useState("");
  const [categories, setCategories] = useState<string[]>([]);
  const [trends, setTrends] = useState<TrendSummary[]>([]);
  const [radar, setRadar] = useState<TrendSummary[]>([]);
  const [showing, setShowing] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getToken();
      const params = new URLSearchParams({ filter });
      if (country) params.set("country", country);
      if (query.trim()) params.set("q", query.trim());
      if (category) params.set("category", category);
      const data = await apiGet<TrendListResponse>(`/api/trends?${params.toString()}`, token);
      setTrends(data.trends ?? []);
      setRadar(data.radar ?? []);
      setCategories(data.categories ?? []);
      setShowing(data.showing ?? "");
    } catch (err) {
      console.error(err);
      setTrends([]);
      setRadar([]);
    } finally {
      setLoading(false);
    }
  }, [category, country, filter, getToken, query]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, query ? 250 : 0);
    return () => clearTimeout(timer);
  }, [load, query]);

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-border bg-background/80 backdrop-blur-md">
        <div className="flex items-center gap-3 px-4 py-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600">
            <TrendingUp className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-xl font-bold">Trends</h1>
            <p className="text-sm text-muted-foreground">
              Discover conversations shaping your community
            </p>
          </div>
        </div>
        <div className="px-4 pb-3">
          <div className="flex items-center gap-2 rounded-full bg-muted px-4 py-2.5">
            <Search className="h-4 w-4 text-muted-foreground" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search conversations"
              className="w-full bg-transparent text-sm outline-none"
            />
          </div>
        </div>
        <nav className="flex overflow-x-auto px-2">
          {TREND_FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={cn(
                "shrink-0 border-b-2 px-3 py-2.5 text-sm font-bold",
                filter === item.id
                  ? "border-primary text-foreground"
                  : "border-transparent text-muted-foreground",
              )}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </header>

      {categories.length > 0 ? (
        <div className="flex gap-2 overflow-x-auto px-4 py-3">
          <button
            type="button"
            onClick={() => setCategory("")}
            className={cn(
              "shrink-0 rounded-full px-3 py-1 text-xs font-semibold",
              category === "" ? "bg-primary text-primary-foreground" : "bg-muted",
            )}
          >
            All
          </button>
          {categories.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setCategory(item)}
              className={cn(
                "shrink-0 rounded-full px-3 py-1 text-xs font-semibold capitalize",
                category === item ? "bg-primary text-primary-foreground" : "bg-muted",
              )}
            >
              {item}
            </button>
          ))}
        </div>
      ) : null}

      {showing === "local" && filter === "foryou" ? (
        <p className="px-4 pb-2 text-xs text-muted-foreground">
          Showing nearby conversations. Follow people to personalize this list.
        </p>
      ) : null}

      {radar.length > 0 ? (
        <section className="px-4 pb-2">
          <h2 className="mb-2 flex items-center gap-1.5 text-sm font-bold">
            <Flame className="h-4 w-4 text-amber-500" />
            Trend radar
          </h2>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {radar.map((item) => (
              <Link
                key={item.key}
                href={`/trends/${encodeURIComponent(item.key)}`}
                className="w-44 shrink-0 rounded-2xl border border-border bg-card p-3"
              >
                <p className="line-clamp-2 text-sm font-bold">{item.title}</p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {typeof item.growth === "number" ? `${Math.round(item.growth)}%` : trendStatusLabel(item.status)}
                </p>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {loading ? (
        <div className="space-y-3 p-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-28 w-full rounded-2xl" />
          ))}
        </div>
      ) : trends.length === 0 ? (
        <p className="p-8 text-center text-sm text-muted-foreground">
          No conversations in this view yet.
        </p>
      ) : (
        <div className="space-y-3 p-4">
          {trends.map((trend) => (
            <TrendCard key={trend.key} trend={trend} />
          ))}
        </div>
      )}
    </>
  );
}
