"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useUser } from "@/providers/auth-provider";
import {
  ArrowLeft,
  Heart,
  Loader2,
  MapPin,
  Pencil,
  Radio,
  Share2,
  Star,
  Zap,
} from "lucide-react";
import { LivePulseBadge } from "@/components/market/live-pulse-badge";
import { useActiveLiveHosts } from "@/providers/active-live-hosts-provider";
import {
  marketLiveHubPath,
  marketLiveWatchPath,
  productToMarketLive,
} from "@/lib/market-live";
import { ProductDetailSkeleton } from "@/components/market/product-detail-skeleton";
import { BoostListingDialog } from "@/components/market/boost-listing-dialog";
import { EditProductDialog } from "@/components/market/edit-product-dialog";
import { MarketMessageSellerButton } from "@/components/market/market-message-seller-button";
import { RequireChat } from "@/components/providers/require-chat";
import { ProductCard } from "@/components/market/product-card";
import { VerifiedBadge } from "@/components/shared/VerifiedBadge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { stripNickPrefix } from "@/lib/utils";
import {
  fetchProduct,
  fetchRelated,
  toggleFavorite,
} from "@/lib/marketplace-api";
import { resolveMediaUrl } from "@/lib/media-utils";
import {
  isListingOwner,
  isProductBoosted,
  isProductHiddenFromPublic,
  resolveProductMediaUrl,
} from "@/lib/marketplace-utils";
import type { MarketplaceProduct } from "@/types/marketplace";

export default function ProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const { user } = useUser();

  const [product, setProduct] = useState<MarketplaceProduct | null>(null);
  const [related, setRelated] = useState<MarketplaceProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);
  const [favorited, setFavorited] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [boostOpen, setBoostOpen] = useState(false);
  const { isProductLive, getLiveCallId } = useActiveLiveHosts();

  const loadProduct = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const data = await fetchProduct(id, user?.id);
      const owner = isListingOwner(data, user?.id);
      if (isProductHiddenFromPublic(data) && !owner) {
        router.replace("/market");
        return;
      }
      setProduct(data);
      const rel = await fetchRelated(id);
      setRelated(rel);
    } catch {
      router.replace("/market");
    } finally {
      setLoading(false);
    }
  }, [id, router, user?.id]);

  useEffect(() => {
    void loadProduct();
  }, [loadProduct]);

  const onFavorite = async () => {
    if (!user?.id || !product) return;
    try {
      const res = await toggleFavorite(product._id, user.id);
      setFavorited(res.favorited);
    } catch {
      /* ignore */
    }
  };

  const shareProduct = async () => {
    if (!product || typeof navigator === "undefined") return;
    const text = `${product.title} — KES ${product.price.toLocaleString("en-KE")}`;
    if (navigator.share) {
      await navigator.share({ title: product.title, text });
    } else {
      await navigator.clipboard.writeText(text);
    }
  };

  if (loading) {
    return <ProductDetailSkeleton />;
  }

  if (!product) return null;

  const media = product.media?.length
    ? product.media
    : [resolveProductMediaUrl(null)];
  const location = [
    product.location?.ward,
    product.location?.constituency,
    product.location?.county,
  ]
    .filter(Boolean)
    .join(", ");

  const sellerAvatarUrl = product.seller?.image
    ? resolveMediaUrl(product.seller.image)
    : null;
  const isOwner = isListingOwner(product, user?.id);
  const boosted = isProductBoosted(product);
  const listingLive = isProductLive(product);
  const liveCallId = getLiveCallId(product);
  const boostDaysLeft = product.boostExpiresAt
    ? Math.max(
        0,
        Math.ceil(
          (new Date(product.boostExpiresAt).getTime() - Date.now()) /
            (1000 * 60 * 60 * 24),
        ),
      )
    : 0;

  return (
    <div className="pb-8">
      <div className="sticky top-0 z-20 flex items-center justify-between border-b border-border bg-background/90 px-4 py-3 backdrop-blur-md">
        <Link
          href="/market"
          className="flex items-center gap-2 text-sm font-medium hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" />
          Marketplace
        </Link>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void onFavorite()}
            className="rounded-full p-2 hover:bg-muted"
            aria-label="Favorite"
          >
            <Heart
              className={[
                "h-5 w-5",
                favorited ? "fill-red-500 text-red-500" : "",
              ].join(" ")}
            />
          </button>
          <button
            type="button"
            onClick={() => void shareProduct()}
            className="rounded-full p-2 hover:bg-muted"
            aria-label="Share"
          >
            <Share2 className="h-5 w-5" />
          </button>
        </div>
      </div>

      <div className="relative aspect-square max-h-[480px] w-full bg-muted">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={resolveProductMediaUrl(media[activeIndex])}
          alt={product.title}
          className="h-full w-full object-cover"
        />
        {listingLive && (
          <div className="absolute left-3 top-3 z-10">
            {liveCallId ? (
              <Link href={marketLiveWatchPath(liveCallId)}>
                <LivePulseBadge />
              </Link>
            ) : (
              <LivePulseBadge />
            )}
          </div>
        )}
        {media.length > 1 && (
          <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-2">
            {media.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setActiveIndex(i)}
                className={[
                  "h-2 w-2 rounded-full",
                  i === activeIndex ? "bg-primary" : "bg-white/70",
                ].join(" ")}
                aria-label={`Image ${i + 1}`}
              />
            ))}
          </div>
        )}
      </div>

      <div className="space-y-4 p-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {product.category}
            {product.condition ? ` · ${product.condition}` : ""}
          </p>
          <h1 className="mt-1 text-2xl font-bold">{product.title}</h1>
          <p className="mt-2 text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
            KES {product.price.toLocaleString("en-KE")}
          </p>
        </div>

        {isOwner && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl bg-[#FF6B00]/10 px-3 py-3">
            <Zap className="h-4 w-4 shrink-0 text-[#FF6B00]" />
            <p className="min-w-0 flex-1 text-sm text-muted-foreground">
              {boosted && boostDaysLeft > 0
                ? `Promoted · ${boostDaysLeft} day${boostDaysLeft === 1 ? "" : "s"} left`
                : "Boost this listing to reach more buyers"}
            </p>
            <Button
              size="sm"
              className="bg-[#FF6B00] hover:bg-[#e55f00]"
              onClick={() => setBoostOpen(true)}
            >
              {boosted ? "Extend" : "Boost"}
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="gap-1"
              onClick={() => setEditOpen(true)}
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </Button>
            <Button
              size="sm"
              className="gap-1 bg-[#FE2C55] hover:bg-[#e5284f]"
              asChild
            >
              <Link href={marketLiveHubPath(productToMarketLive(product))}>
                <Radio className="h-3.5 w-3.5" />
                Go live
              </Link>
            </Button>
          </div>
        )}

        {product.seller && (
          <Link
            href={`/profile/${product.seller.clerkId}`}
            className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3 transition-colors hover:bg-accent/30"
          >
            <Avatar className="h-11 w-11 shrink-0">
              {sellerAvatarUrl ? (
                <AvatarImage
                  src={sellerAvatarUrl}
                  alt={product.seller.name}
                />
              ) : null}
              <AvatarFallback className="bg-primary/10 text-sm font-bold text-primary">
                {(
                  stripNickPrefix(product.seller.name) ||
                  product.seller.name ||
                  "S"
                )
                  .trim()
                  .charAt(0)
                  .toUpperCase() || "S"}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1">
                <span className="truncate font-semibold">
                  {product.seller.name}
                </span>
                {product.seller.isVerified && <VerifiedBadge size={14} />}
              </div>
              {product.seller.ratingCount > 0 && (
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                  {product.seller.ratingAvg.toFixed(1)} (
                  {product.seller.ratingCount} reviews)
                </span>
              )}
            </div>
          </Link>
        )}

        {location && (
          <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <MapPin className="h-4 w-4 shrink-0" />
            {location}
          </p>
        )}

        {product.description && (
          <div>
            <h2 className="mb-1 text-sm font-bold">Description</h2>
            <p className="whitespace-pre-wrap text-sm text-muted-foreground">
              {product.description}
            </p>
          </div>
        )}

        {!isOwner && (
          <RequireChat
            fallback={
              <Button className="w-full gap-2" size="lg" disabled>
                <Loader2 className="h-4 w-4 animate-spin" />
                Connecting chat…
              </Button>
            }
          >
            <MarketMessageSellerButton product={product} />
          </RequireChat>
        )}

        {related.length > 0 && (
          <section>
            <h2 className="mb-3 text-base font-bold">Related listings</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {related.map((item) => {
                const live = isProductLive(item);
                const callId = getLiveCallId(item);
                return (
                  <ProductCard
                    key={item._id}
                    item={item}
                    href={`/market/${item._id}`}
                    isLive={live}
                    liveHref={
                      callId ? marketLiveWatchPath(callId) : undefined
                    }
                  />
                );
              })}
            </div>
          </section>
        )}
      </div>

      {isOwner && (
        <>
          <EditProductDialog
            open={editOpen}
            onOpenChange={setEditOpen}
            product={product}
            onUpdated={() => void loadProduct()}
            onDeleted={() => router.push("/market/seller")}
          />
          <BoostListingDialog
            open={boostOpen}
            onOpenChange={setBoostOpen}
            productId={product._id}
            productTitle={product.title}
            ownerUserId={product.userId}
            onSuccess={() => void loadProduct()}
          />
        </>
      )}
    </div>
  );
}
