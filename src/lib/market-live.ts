import type { RtcCall } from "@/lib/rtc/rtc-call";
import type { MarketplaceProduct } from "@/types/marketplace";

export const STREAM_KIND_MARKET = "market" as const;
export const STREAM_KIND_COMMUNITY = "community" as const;

export type StreamKind =
  | typeof STREAM_KIND_MARKET
  | typeof STREAM_KIND_COMMUNITY;

export type MarketLiveProduct = {
  productId: string;
  title: string;
  price: number;
  image?: string;
};

export function parseMarketCallId(callId: string): {
  productId?: string;
  hostId?: string;
} {
  if (!callId.startsWith("market_")) return {};

  const rest = callId.slice(7);
  const lastSep = rest.lastIndexOf("_");
  if (lastSep <= 0) return {};

  const ts = rest.slice(lastSep + 1);
  if (!/^\d+$/.test(ts)) return {};

  const middle = rest.slice(0, lastSep);
  const productMatch = middle.match(/^([a-f0-9]{24})_(.+)$/i);
  if (productMatch) {
    return { productId: productMatch[1], hostId: productMatch[2] };
  }

  return { hostId: middle };
}

export function isMarketLiveCall(call: RtcCall): boolean {
  const custom = call.state?.custom as Record<string, unknown> | undefined;
  if (custom?.streamKind === STREAM_KIND_MARKET) return true;
  if (custom?.marketLive === true) return true;
  return call.id.startsWith("market_");
}

/** Audio space — not a video livestream (mobile: `variant === "audio"` / `audio_*` ids). */
export function isAudioRoomCall(
  call: { id: string; state?: { custom?: Record<string, unknown> } },
): boolean {
  const custom = call.state?.custom as Record<string, unknown> | undefined;
  if (custom?.callMode === "audio") return true;
  if (custom?.streamKind === "audio") return true;
  return call.id.startsWith("audio_");
}

export function isCommunityLiveCall(call: RtcCall): boolean {
  return !isMarketLiveCall(call) && !isAudioRoomCall(call);
}

export function marketLiveCallId(
  hostClerkId: string,
  productId?: string,
): string {
  const stamp = Date.now();
  if (productId) {
    return `market_${productId}_${hostClerkId}_${stamp}`;
  }
  return `market_${hostClerkId}_${stamp}`;
}

export function marketLiveHubPath(product?: MarketLiveProduct): string {
  if (!product) return "/market/live?startMarketLive=1";
  const q = new URLSearchParams({
    startMarketLive: "1",
    productId: product.productId,
    productTitle: product.title,
    productPrice: String(product.price),
  });
  if (product.image) q.set("productImage", product.image);
  return `/market/live?${q.toString()}`;
}

export function marketLiveWatchPath(callId: string): string {
  return `/live/${encodeURIComponent(callId)}?market=1`;
}

/** Viewer URL for any active livestream call id (community or market). */
export function liveWatchPathForCallId(callId: string): string {
  if (callId.startsWith("market_")) return marketLiveWatchPath(callId);
  return `/live/${encodeURIComponent(callId)}`;
}

export function marketLiveHostPath(
  callId: string,
  product?: MarketLiveProduct,
): string {
  const q = new URLSearchParams({ host: "true", market: "1" });
  if (product) {
    q.set("productId", product.productId);
    q.set("productTitle", product.title);
    q.set("productPrice", String(product.price));
    if (product.image) q.set("productImage", product.image);
  }
  return `/live/${encodeURIComponent(callId)}?${q.toString()}`;
}

export function parseMarketLiveSearchParams(
  params: URLSearchParams,
): MarketLiveProduct | null {
  const productId = params.get("productId");
  if (!productId) return null;
  return {
    productId,
    title: params.get("productTitle") || "Live sale",
    price: Number(params.get("productPrice")) || 0,
    image: params.get("productImage") || undefined,
  };
}

export function productFromLiveCustom(
  custom: Record<string, unknown> | undefined,
): MarketLiveProduct | null {
  if (custom?.streamKind !== STREAM_KIND_MARKET && custom?.marketLive !== true) {
    if (!custom?.productId) return null;
  }
  if (!custom?.productId || typeof custom.productId !== "string") return null;
  return {
    productId: custom.productId,
    title:
      typeof custom.productTitle === "string"
        ? custom.productTitle
        : "Product",
    price: Number(custom.productPrice) || 0,
    image:
      typeof custom.productImage === "string"
        ? custom.productImage
        : undefined,
  };
}

export function productToMarketLive(product: MarketplaceProduct): MarketLiveProduct {
  return {
    productId: product._id,
    title: product.title,
    price: product.price,
    image: product.media?.[0],
  };
}

export function isProductLiveOnStream(
  product: Pick<MarketplaceProduct, "_id" | "userId"> & {
    seller?: { clerkId?: string } | null;
  },
  liveProductIds: ReadonlySet<string>,
  liveSellerIds: ReadonlySet<string>,
): boolean {
  const sellerId = product.seller?.clerkId ?? product.userId;
  return (
    liveProductIds.has(String(product._id)) ||
    liveSellerIds.has(String(product.userId)) ||
    liveSellerIds.has(String(sellerId))
  );
}
