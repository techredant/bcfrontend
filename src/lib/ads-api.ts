import { apiGet, apiPost } from "@/lib/api";
import type { SponsoredAd } from "@/types/ads";

export async function fetchAdsForFeed(params: {
  viewerClerkId?: string;
  levelType?: string;
  levelValue?: string;
  excludeAdIds?: string;
}) {
  return apiGet<{ ads: SponsoredAd[]; feedAdInterval: number }>(
    "/api/ads/delivery",
    null,
    { params },
  );
}

export async function trackAdImpression(
  adId: string,
  body: Record<string, unknown>,
) {
  return apiPost(`/api/ads/${adId}/impression`, body);
}

export async function trackAdClick(adId: string, body: Record<string, unknown>) {
  return apiPost<{ ctaUrl?: string }>(`/api/ads/${adId}/click`, body);
}

export async function fetchAdvertiserCampaigns(clerkId: string) {
  return apiGet(`/api/advertiser/campaigns/${clerkId}`);
}

export async function createAdCampaign(body: Record<string, unknown>) {
  return apiPost("/api/advertiser/campaigns", body);
}

export async function payForCampaign(
  campaignId: string,
  body: Record<string, unknown>,
) {
  return apiPost(`/api/advertiser/campaigns/${campaignId}/pay`, body);
}
