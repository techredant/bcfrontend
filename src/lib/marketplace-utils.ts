import { API_PUBLIC_URL } from "@/constants/api";
import type { MarketplaceProduct } from "@/types/marketplace";

const PLACEHOLDER =
  "https://via.placeholder.com/300x300?text=No+Image";

const HIDDEN_MOD_STATES = new Set([
  "warned",
  "limited",
  "under_review",
  "removed",
  "hidden",
]);

export function resolveProductMediaUrl(url?: string | null): string {
  if (!url) return PLACEHOLDER;
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  const path = url.startsWith("/") ? url : `/${url}`;
  return `${API_PUBLIC_URL}${path}`;
}

export function isListingOwner(
  product: { userId: string },
  clerkId: string | null | undefined,
): boolean {
  return Boolean(clerkId && product.userId === clerkId);
}

export function isProductBoosted(item: {
  isPromoted?: boolean;
  boostExpiresAt?: string | null;
}): boolean {
  return Boolean(
    item.isPromoted &&
      item.boostExpiresAt &&
      new Date(item.boostExpiresAt) > new Date(),
  );
}

/** Public market surfaces must not show moderator-warned / removed listings. */
export function isProductHiddenFromPublic(
  product: Pick<
    MarketplaceProduct,
    "moderationPublic" | "availability" | "status"
  >,
): boolean {
  const state = String(product.moderationPublic?.state || "").toLowerCase();
  if (HIDDEN_MOD_STATES.has(state)) return true;
  if (String(product.availability || "").toLowerCase() === "unavailable") {
    return true;
  }
  if (String(product.status || "").toLowerCase() === "flagged") return true;
  return false;
}

export function filterPublicMarketplaceProducts(
  products: MarketplaceProduct[],
): MarketplaceProduct[] {
  return products.filter((p) => !isProductHiddenFromPublic(p));
}
