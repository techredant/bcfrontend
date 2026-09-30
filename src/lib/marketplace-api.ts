import { api, apiGet, apiPost, apiPut } from "@/lib/api";
import { filterPublicMarketplaceProducts } from "@/lib/marketplace-utils";
import type {
  FeedResponse,
  MarketPlansResponse,
  MarketplaceProduct,
  ProductFilters,
  SellerAnalytics,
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
  limit = 5,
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
  if (filters.country) params.country = filters.country;
  if (filters.verifiedOnly) params.verifiedOnly = "true";
  if (filters.userId) params.userId = filters.userId;
  return params;
}

export async function fetchProductFeed(
  page: number,
  filters: ProductFilters,
  limit = 5,
): Promise<FeedResponse> {
  const params = feedParams(page, filters, limit);
  const qs = new URLSearchParams(params).toString();
  const res = await apiGet<FeedResponse>(`/api/products/feed?${qs}`);
  // Seller inventory (userId filter) keeps warned listings for the owner.
  if (filters.userId) return res;
  const products = filterPublicMarketplaceProducts(res.products ?? []);
  return { ...res, products };
}

export async function fetchSellerListings(
  userId: string,
  limit = 50,
): Promise<MarketplaceProduct[]> {
  const qs = new URLSearchParams({
    page: "1",
    limit: String(limit),
    sort: "newest",
    userId,
  }).toString();
  const res = await apiGet<FeedResponse>(`/api/products/feed?${qs}`);
  return res.products ?? [];
}

export async function fetchPromoted(
  country?: string | null,
): Promise<MarketplaceProduct[]> {
  const qs = country
    ? `?country=${encodeURIComponent(country)}`
    : "";
  const products = await apiGet<MarketplaceProduct[]>(
    `/api/products/promoted${qs}`,
  );
  return filterPublicMarketplaceProducts(products ?? []);
}

export async function fetchTrending(
  country?: string | null,
): Promise<MarketplaceProduct[]> {
  const qs = country
    ? `?country=${encodeURIComponent(country)}`
    : "";
  const products = await apiGet<MarketplaceProduct[]>(
    `/api/products/trending${qs}`,
  );
  return filterPublicMarketplaceProducts(products ?? []);
}

export async function fetchProduct(
  id: string,
  viewerId?: string | null,
): Promise<MarketplaceProduct> {
  const qs = viewerId
    ? `?userId=${encodeURIComponent(viewerId)}`
    : "";
  return apiGet<MarketplaceProduct>(`/api/products/${id}${qs}`);
}

export async function fetchRelated(id: string): Promise<MarketplaceProduct[]> {
  const products = await apiGet<MarketplaceProduct[]>(
    `/api/products/related/${id}`,
  );
  return filterPublicMarketplaceProducts(products ?? []);
}

export async function createProduct(body: {
  title: string;
  price: number;
  description: string;
  category: string;
  media: string[];
  userId: string;
  phoneNumber: string;
  condition?: "new" | "used";
}): Promise<MarketplaceProduct> {
  return apiPost<MarketplaceProduct>("/api/products", body);
}

export async function updateProduct(
  id: string,
  body: Record<string, unknown>,
): Promise<MarketplaceProduct> {
  return apiPut<MarketplaceProduct>(`/api/products/${id}`, body);
}

export async function deleteProduct(id: string, userId: string): Promise<void> {
  await api.delete(`/api/products/${id}`, { data: { userId } });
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

export async function fetchSellerAnalytics(
  userId: string,
): Promise<SellerAnalytics> {
  return apiGet<SellerAnalytics>(`/api/marketplace/analytics/${userId}`);
}

export async function fetchMarketPlans(): Promise<MarketPlansResponse> {
  return apiGet<MarketPlansResponse>("/api/marketplace/plans");
}

export async function payBoost(body: {
  productId: string;
  userId: string;
  planId: string;
  phoneNumber: string;
}) {
  return apiPost<{
    activated?: boolean;
    message?: string;
  }>("/api/marketplace/boost/pay", body);
}

export async function paySellerSubscription(body: {
  userId: string;
  phoneNumber: string;
}) {
  return apiPost<{
    activated?: boolean;
    message?: string;
  }>("/api/marketplace/subscribe/pay", body);
}

export const KENYA_PHONE_RE = /^(\+254|0)[0-9]{9}$/;
