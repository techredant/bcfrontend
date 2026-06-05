"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useAuth } from "@/providers/auth-provider";
import {
  Bookmark,
  Heart,
  MessageCircle,
  MoreHorizontal,
  Share2,
  BadgeCheck,
  ExternalLink,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { SponsoredAd } from "@/types/ads";
import {
  trackAdClick,
  trackAdImpression,
} from "@/lib/ads-api";
import { apiPost } from "@/lib/api";

type Props = {
  ad: SponsoredAd;
  levelType?: string | null;
  levelValue?: string | null;
};

export function SponsoredAdCard({ ad, levelType, levelValue }: Props) {
  const { userId } = useAuth();
  const impressionSent = useRef(false);
  const [liked, setLiked] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (impressionSent.current) return;
    impressionSent.current = true;
    void trackAdImpression(ad._id, {
      viewerClerkId: userId ?? undefined,
      levelType,
      levelValue,
    });
  }, [ad._id, userId, levelType, levelValue]);

  const handleCta = async () => {
    const res = await trackAdClick(ad._id, {
      viewerClerkId: userId ?? undefined,
      clickType: "cta",
    });
    const url = res?.ctaUrl || ad.ctaUrl;
    if (url) window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleHide = async () => {
    if (!userId) return;
    await apiPost(`/api/ads/${ad._id}/hide`, { viewerClerkId: userId });
    setMenuOpen(false);
  };

  const mainMedia = ad.media?.[0]?.url;

  return (
    <article className="border-b border-border/60 px-4 py-4 transition-colors hover:bg-muted/20">
      <div className="flex items-start justify-between gap-3">
        <Link href={`/ads/${ad._id}`} className="flex min-w-0 flex-1 items-center gap-3">
          <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-full bg-muted">
            {ad.businessLogo ? (
              <Image
                src={ad.businessLogo}
                alt=""
                fill
                className="object-cover"
                unoptimized
              />
            ) : (
              <span className="flex h-full w-full items-center justify-center text-xs text-muted-foreground">
                Ad
              </span>
            )}
          </div>
          <div className="min-w-0">
            <p className="flex items-center gap-1 truncate font-semibold text-foreground">
              {ad.businessName}
              {ad.isVerified && (
                <BadgeCheck className="h-4 w-4 shrink-0 text-sky-500" />
              )}
            </p>
            <p className="text-xs text-muted-foreground">
              {ad.label || "Sponsored"}
            </p>
          </div>
        </Link>
        <div className="relative">
          <button
            type="button"
            className="rounded-full p-2 text-muted-foreground hover:bg-muted"
            onClick={() => setMenuOpen((v) => !v)}
          >
            <MoreHorizontal className="h-5 w-5" />
          </button>
          {menuOpen && (
            <div className="absolute right-0 z-10 mt-1 w-40 rounded-xl border border-border bg-popover py-1 shadow-lg">
              <button
                type="button"
                className="w-full px-4 py-2 text-left text-sm hover:bg-muted"
                onClick={handleHide}
              >
                Hide ad
              </button>
            </div>
          )}
        </div>
      </div>

      {ad.caption && (
        <p className="mt-3 text-[15px] leading-relaxed text-foreground">
          {ad.caption}
        </p>
      )}

      {mainMedia && (
        <Link href={`/ads/${ad._id}`} className="mt-3 block overflow-hidden rounded-2xl">
          <div className="relative aspect-[16/10] w-full bg-muted">
            <Image
              src={mainMedia}
              alt=""
              fill
              className="object-cover"
              unoptimized
            />
          </div>
        </Link>
      )}

      <button
        type="button"
        onClick={handleCta}
        className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
      >
        {ad.ctaLabel || "Learn More"}
        <ExternalLink className="h-4 w-4" />
      </button>

      <div className="mt-3 flex max-w-md justify-between text-muted-foreground">
        <button
          type="button"
          className={cn(
            "flex items-center gap-1.5 rounded-full px-2 py-1 text-sm hover:text-rose-500",
            liked && "text-rose-500",
          )}
          onClick={() => {
            setLiked((v) => !v);
            void apiPost(`/api/ads/${ad._id}/engage`, {
              type: "like",
              viewerClerkId: userId,
            });
          }}
        >
          <Heart className={cn("h-5 w-5", liked && "fill-current")} />
          {(ad.likeCount || 0) + (liked ? 1 : 0)}
        </button>
        <Link
          href={`/ads/${ad._id}`}
          className="flex items-center gap-1.5 rounded-full px-2 py-1 text-sm hover:text-foreground"
        >
          <MessageCircle className="h-5 w-5" />
          {ad.commentCount || 0}
        </Link>
        <button
          type="button"
          className="flex items-center gap-1.5 rounded-full px-2 py-1 text-sm hover:text-foreground"
          onClick={() =>
            apiPost(`/api/ads/${ad._id}/engage`, {
              type: "share",
              viewerClerkId: userId,
            })
          }
        >
          <Share2 className="h-5 w-5" />
        </button>
        <button
          type="button"
          className="flex items-center gap-1.5 rounded-full px-2 py-1 text-sm hover:text-foreground"
          onClick={() =>
            apiPost(`/api/ads/${ad._id}/engage`, {
              type: "save",
              viewerClerkId: userId,
            })
          }
        >
          <Bookmark className="h-5 w-5" />
        </button>
      </div>
    </article>
  );
}
