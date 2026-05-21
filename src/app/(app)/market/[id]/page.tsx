"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useUser } from "@clerk/nextjs";
import { useChatContext } from "stream-chat-react";
import {
  ArrowLeft,
  Heart,
  Loader2,
  MapPin,
  MessageCircle,
  Share2,
  Star,
} from "lucide-react";
import { ProductCard } from "@/components/market/product-card";
import { VerifiedBadge } from "@/components/shared/VerifiedBadge";
import { Button } from "@/components/ui/button";
import {
  fetchProduct,
  fetchRelated,
  toggleFavorite,
  trackChatStarted,
} from "@/lib/marketplace-api";
import { resolveProductMediaUrl } from "@/lib/marketplace-utils";
import { startDirectChat } from "@/lib/start-chat";
import type { MarketplaceProduct } from "@/types/marketplace";

export default function ProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const { user } = useUser();
  const { client } = useChatContext();

  const [product, setProduct] = useState<MarketplaceProduct | null>(null);
  const [related, setRelated] = useState<MarketplaceProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);
  const [favorited, setFavorited] = useState(false);
  const [chatLoading, setChatLoading] = useState(false);

  const loadProduct = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const data = await fetchProduct(id);
      setProduct(data);
      const rel = await fetchRelated(id);
      setRelated(rel);
    } catch {
      router.replace("/market");
    } finally {
      setLoading(false);
    }
  }, [id, router]);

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

  const messageSeller = async () => {
    if (!client?.userID || !product?.userId || !product.seller) return;
    setChatLoading(true);
    try {
      const channelId = await startDirectChat(client, client.userID, {
        clerkId: product.userId,
        nickName: product.seller.name,
        image: product.seller.image,
      });
      const channel = client.channel("messaging", channelId);
      await channel.watch();
      const imageUrl = resolveProductMediaUrl(product.media?.[0]);
      await channel.sendMessage({
        text: `Hi, I'm interested in "${product.title}" (KES ${product.price.toLocaleString("en-KE")})`,
        // Custom product fields match mobile Stream messages
        ...({
          productId: product._id,
          product: {
            id: product._id,
            title: product.title,
            price: product.price,
            image: imageUrl,
            category: product.category,
          },
        } as Record<string, unknown>),
        attachments: [
          {
            type: "image",
            image_url: imageUrl,
            ...({
              productId: product._id,
              title: product.title,
              price: product.price,
            } as Record<string, unknown>),
          },
        ],
      });
      await trackChatStarted(product._id);
      router.push(`/messages/${channelId}`);
    } catch (err) {
      console.error(err);
    } finally {
      setChatLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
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

        {product.seller && (
          <div className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">
              {(product.seller.name || "S")[0]}
            </div>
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
          </div>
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

        {product.userId !== user?.id && (
          <Button
            className="w-full gap-2"
            size="lg"
            onClick={() => void messageSeller()}
            disabled={chatLoading || !client}
          >
            {chatLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <MessageCircle className="h-4 w-4" />
            )}
            Message seller
          </Button>
        )}

        {related.length > 0 && (
          <section>
            <h2 className="mb-3 text-base font-bold">Related listings</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {related.map((item) => (
                <ProductCard
                  key={item._id}
                  item={item}
                  href={`/market/${item._id}`}
                />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
