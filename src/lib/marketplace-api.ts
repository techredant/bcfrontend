import { apiGet, apiPost } from "@/lib/api";
import type {
  FeedResponse,
  MarketplaceProduct,
  ProductFilters,
} from "@/types/marketplace";

export const MARKET_CATEGORIES = [
  "Electronics",
  "Mobile Phones",
  "Fashion",
  "Home & Garden",
  "Vehicles & Cars",
  "Real Estate",
  "Health & Beauty",
  "Sports & Fitness",
  "Services",
  "Agriculture",
] as const;

function feedParams(
  page: number,
  filters: ProductFilters,
  limit = 20,
): Record<string, string> {
  const params: Record<string, string> = {
    page: String(page),
    limit: String(limit),
    sort: filters.sort || "relevance",
  };
  if (filters.q) params.q = filters.q;
  if (filters.category) params.category = filters.category;
  if (filters.condition) params.condition = filters.condition;
  if (filters.minPrice) params.minPrice = filters.minPrice;
  if (filters.maxPrice) params.maxPrice = filters.maxPrice;
  if (filters.county) params.county = filters.county;
  if (filters.verifiedOnly) params.verifiedOnly = "true";
  return params;
}

export async function fetchProductFeed(
  page: number,
  filters: ProductFilters,
  limit = 20,
): Promise<FeedResponse> {
  const params = feedParams(page, filters, limit);
  const qs = new URLSearchParams(params).toString();
  return apiGet<FeedResponse>(`/api/products/feed?${qs}`);
}

export async function fetchPromoted(): Promise<MarketplaceProduct[]> {
  return apiGet<MarketplaceProduct[]>("/api/products/promoted");
}

export async function fetchTrending(): Promise<MarketplaceProduct[]> {
  return apiGet<MarketplaceProduct[]>("/api/products/trending");
}

export async function fetchProduct(id: string): Promise<MarketplaceProduct> {
  return apiGet<MarketplaceProduct>(`/api/products/${id}`);
}

export async function fetchRelated(id: string): Promise<MarketplaceProduct[]> {
  return apiGet<MarketplaceProduct[]>(`/api/products/related/${id}`);
}

export async function toggleFavorite(
  productId: string,
  userId: string,
): Promise<{ favorited: boolean }> {
  return apiPost<{ favorited: boolean }>(
    `/api/products/${productId}/favorite`,
    { userId },
  );
}

export async function reportProduct(body: {
  productId: string;
  reporterId: string;
  reason: string;
  details?: string;
}) {
  return apiPost("/api/marketplace/report", body);
}

export async function trackChatStarted(productId: string) {
  await apiPost("/api/marketplace/chat-started", { productId });
}
