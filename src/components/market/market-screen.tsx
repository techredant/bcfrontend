"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  BarChart3,
  Loader2,
  Radio,
  Search,
  SlidersHorizontal,
  TrendingUp,
  Zap,
} from "lucide-react";
import { useActiveLiveHosts } from "@/providers/active-live-hosts-provider";
import { CACHE_TTL, fetchWithCache } from "@/lib/stale-fetch";
import { marketLiveWatchPath } from "@/lib/market-live";
import { ProductCard } from "@/components/market/product-card";
import { MarketSkeleton } from "@/components/market/market-skeleton";
import { MarketFilterDialog } from "@/components/market/market-filter-dialog";
import { useMarketplaceFeed } from "@/hooks/use-marketplace-feed";
import {
  fetchPromoted,
  fetchTrending,
  MARKET_CATEGORIES,
} from "@/lib/marketplace-api";
import type { MarketplaceProduct, ProductFilters } from "@/types/marketplace";
import { useUserStore } from "@/stores/userStore";

function productHref(id: string) {
  return `/market/${id}`;
}

export function MarketScreen() {
  const viewerCountry = useUserStore((s) => s.userDetails?.country?.trim() || undefined);
  const [searchText, setSearchText] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [filters, setFilters] = useState<ProductFilters>({ sort: "relevance" });
  const [filterOpen, setFilterOpen] = useState(false);
  const [promoted, setPromoted] = useState<MarketplaceProduct[]>([]);
  const [trending, setTrending] = useState<MarketplaceProduct[]>([]);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const skipFilterReloadRef = useRef(true);
  const { isProductLive, getLiveCallId } = useActiveLiveHosts();

  const activeFilters: ProductFilters = {
    ...filters,
    q: searchText.trim() || undefined,
    category: selectedCategory ?? filters.category ?? undefined,
    country: viewerCountry,
  };

  const {
    products,
    loading,
    refreshing,
    loadingMore,
    hasMore,
    refresh,
    loadMore,
    initialLoad,
  } = useMarketplaceFeed(activeFilters);

  const loadHighlights = useCallback(async () => {
    try {
      const data = await fetchWithCache(
        "market:highlights:" + (viewerCountry || "all"),
        async () => {
          const [p, t] = await Promise.all([
            fetchPromoted(viewerCountry),
            fetchTrending(viewerCountry),
          ]);
          return { promoted: p, trending: t };
        },
        { ttl: CACHE_TTL.marketHighlights },
      );
      setPromoted(data.promoted);
      setTrending(data.trending);
    } catch {
      /* optional sections */
    }
  }, [viewerCountry]);

  useEffect(() => {
    void initialLoad();
    void loadHighlights();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    void loadHighlights();
  }, [loadHighlights]);

  useEffect(() => {
    if (skipFilterReloadRef.current) {
      skipFilterReloadRef.current = false;
      return;
    }
    const t = setTimeout(() => {
      void initialLoad();
    }, 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchText, selectedCategory, viewerCountry, JSON.stringify(filters)]);

  useEffect(() => {
    const el = loadMoreRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) void loadMore();
      },
      { rootMargin: "200px" },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [loadMore, products.length]);

  if (loading && products.length === 0) {
    return <MarketSkeleton />;
  }

  return (
    <div className="min-h-0 flex-1">
      <header className="sticky top-0 z-20 border-b border-border bg-background/90 backdrop-blur-md">
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <h1 className="text-xl font-extrabold  tracking-tight">Marketplace</h1>
          <div className="flex items-center gap-2">
            <Link
              href="/market/live"
              className="flex items-center gap-1.5 rounded-full bg-[#FE2C55]/10 px-3 py-2 text-xs font-bold text-[#FE2C55] hover:bg-[#FE2C55]/15"
              title="Market live"
            >
              <Radio className="h-4 w-4" />
              Live
            </Link>
            <Link
              href="/market/seller"
              className="rounded-xl border border-border bg-card p-2.5 text-primary hover:bg-muted"
              title="Seller dashboard"
              aria-label="Seller dashboard"
            >
              <BarChart3 className="h-[18px] w-[18px]" />
            </Link>
            <Link
              href="/market/sell"
              className="rounded-full bg-[#4caf50] px-4 py-2 text-sm font-bold text-white hover:opacity-95"
            >
              Sell
            </Link>
          </div>
        </div>

        <div className="px-4 pb-3">
          <div className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-1">
            <Search className="h-[18px] w-[18px] shrink-0 text-muted-foreground" />
            <input
              type="search"
              placeholder="Search phones, fashion, cars..."
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              className="min-w-0 flex-1 bg-transparent py-2.5 text-sm outline-none"
            />
            <button
              type="button"
              onClick={() => setFilterOpen(true)}
              className="shrink-0 rounded-lg p-1 text-primary hover:bg-muted"
              aria-label="Filters"
            >
              <SlidersHorizontal className="h-[22px] w-[22px]" />
            </button>
          </div>
        </div>

        <div className="flex gap-2 overflow-x-auto px-4 pb-3 scrollbar-none">
          <button
            type="button"
            onClick={() => setSelectedCategory(null)}
            className={[
              "shrink-0 rounded-full px-3.5 py-2 text-xs font-semibold",
              selectedCategory === null
                ? "bg-primary text-primary-foreground"
                : "bg-card text-foreground",
            ].join(" ")}
          >
            All
          </button>
          {MARKET_CATEGORIES.map((cat) => {
            const selected = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(selected ? null : cat)}
                className={[
                  "shrink-0 rounded-full px-3.5 py-2 text-xs",
                  selected
                    ? "bg-primary font-semibold text-primary-foreground"
                    : "bg-card text-foreground",
                ].join(" ")}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </header>

      <div className="p-4">
        {promoted.length > 0 && (
          <section className="mb-5">
            <div className="mb-2.5 flex items-center gap-1.5 px-1">
              <Zap className="h-[18px] w-[18px] text-[#FF6B00]" />
              <h2 className="text-base font-bold">Promoted</h2>
            </div>
            <div className="flex gap-3 overflow-x-auto pb-1 scrollbar-none">
              {promoted.map((item) => {
                const live = isProductLive(item);
                const callId = getLiveCallId(item);
                return (
                  <ProductCard
                    key={item._id}
                    item={item}
                    href={productHref(item._id)}
                    compact
                    isLive={live}
                    liveHref={callId ? marketLiveWatchPath(callId) : undefined}
                  />
                );
              })}
            </div>
          </section>
        )}

        {trending.length > 0 && (
          <section className="mb-5">
            <div className="mb-2.5 flex items-center gap-1.5 px-1">
              <TrendingUp className="h-[18px] w-[18px] text-primary" />
              <h2 className="text-base font-bold">Trending</h2>
            </div>
            <div className="flex gap-3 overflow-x-auto pb-1 scrollbar-none">
              {trending.map((item) => {
                const live = isProductLive(item);
                const callId = getLiveCallId(item);
                return (
                  <ProductCard
                    key={`t-${item._id}`}
                    item={item}
                    href={productHref(item._id)}
                    compact
                    isLive={live}
                    liveHref={callId ? marketLiveWatchPath(callId) : undefined}
                  />
                );
              })}
            </div>
          </section>
        )}

        <div className="mb-3 flex items-center justify-between px-1">
          <h2 className="text-[15px] font-bold">All listings</h2>
          <button
            type="button"
            onClick={() => {
              void refresh();
              void loadHighlights();
            }}
            disabled={refreshing}
            className="text-xs font-medium text-primary disabled:opacity-50"
          >
            {refreshing ? "Refreshing…" : "Refresh"}
          </button>
        </div>

        {products.length === 0 ? (
          <p className="py-10 text-center text-muted-foreground">
            No products found. Try adjusting filters.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {products.map((item) => {
              const live = isProductLive(item);
              const callId = getLiveCallId(item);
              return (
                <ProductCard
                  key={item._id}
                  item={item}
                  href={productHref(item._id)}
                  isLive={live}
                  liveHref={callId ? marketLiveWatchPath(callId) : undefined}
                />
              );
            })}
          </div>
        )}

        <div ref={loadMoreRef} className="flex justify-center py-6">
          {loadingMore && (
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          )}
          {!hasMore && products.length > 0 && !loadingMore && (
            <p className="text-sm text-muted-foreground">
              You&apos;ve seen it all
            </p>
          )}
        </div>
      </div>

      <MarketFilterDialog
        open={filterOpen}
        onOpenChange={setFilterOpen}
        filters={filters}
        onApply={setFilters}
      />
    </div>
  );
}
