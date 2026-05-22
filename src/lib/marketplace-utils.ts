import { API_PUBLIC_URL } from "@/constants/api";

const PLACEHOLDER =
  "https://via.placeholder.com/300x300?text=No+Image";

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
