"use client";

import Link from "next/link";
import { Zap, Star } from "lucide-react";
import { VerifiedBadge } from "@/components/shared/VerifiedBadge";
import { LivePulseBadge } from "@/components/market/live-pulse-badge";
import {
  isProductBoosted,
  resolveProductMediaUrl,
} from "@/lib/marketplace-utils";
import type { MarketplaceProduct } from "@/types/marketplace";

type Props = {
  item: MarketplaceProduct;
  href: string;
  compact?: boolean;
  isLive?: boolean;
  liveHref?: string;
};

export function ProductCard({
  item,
  href,
  compact = false,
  isLive = false,
  liveHref,
}: Props) {
  const mediaUrl = resolveProductMediaUrl(item.media?.[0]);
  const boosted = isProductBoosted(item);

  return (
    <div
      className={[
        "group overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition-shadow hover:shadow-md",
        compact ? "w-40 shrink-0" : "w-full",
      ].join(" ")}
    >
      <div className="relative">
        <Link href={href} className="block">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={mediaUrl}
            alt={item.title}
            className={[
              "w-full object-cover",
              compact ? "h-[140px]" : "h-40",
            ].join(" ")}
          />
        </Link>
        {isLive && liveHref ? (
          <Link
            href={liveHref}
            className="absolute right-2 top-2 z-10"
            aria-label="Watch live"
          >
            <LivePulseBadge compact={compact} />
          </Link>
        ) : isLive ? (
          <div className="absolute right-2 top-2 z-10">
            <LivePulseBadge compact={compact} />
          </div>
        ) : null}
        {boosted && (
          <span className="pointer-events-none absolute left-2 top-2 flex items-center gap-1 rounded-full bg-[#FF6B00] px-2 py-1 text-[9px] font-bold text-white">
            <Zap className="h-2.5 w-2.5" />
            Promoted
          </span>
        )}
        {item.condition === "new" && (
          <span
            className={[
              "pointer-events-none absolute top-2 rounded-lg bg-black/55 px-2 py-1 text-[9px] font-semibold text-white",
              boosted ? "left-24" : "left-2",
              isLive ? "right-14" : "right-2",
            ].join(" ")}
          >
            New
          </span>
        )}
      </div>

      <Link href={href} className="block p-2.5">
        <p className="line-clamp-2 text-[13px] font-semibold leading-snug">
          {item.title}
        </p>
        <p className="mt-1 text-sm font-extrabold text-emerald-600 dark:text-emerald-400">
          KES {(item.price || 0).toLocaleString("en-KE")}
        </p>
        <div className="mt-1.5 flex min-w-0 items-center gap-1">
          {item.seller?.isVerified && <VerifiedBadge size={12} />}
          <span className="min-w-0 flex-1 truncate text-[10px] text-muted-foreground">
            {item.seller?.name || "Seller"}
          </span>
          {item.seller?.ratingCount ? (
            <span className="flex shrink-0 items-center gap-0.5 text-[10px] text-muted-foreground">
              <Star className="h-2.5 w-2.5 fill-amber-400 text-amber-400" />
              {item.seller.ratingAvg.toFixed(1)}
            </span>
          ) : null}
        </div>
        <span className="mt-1.5 inline-block rounded-full bg-muted px-2 py-0.5 text-[10px]">
          {item.category}
        </span>
      </Link>
      {isLive && (
        <p className="px-2.5 pb-2 text-[10px] font-semibold text-[#FE2C55]">
          Seller is live now
        </p>
      )}
    </div>
  );
}
