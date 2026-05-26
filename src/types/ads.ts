export type AdMediaItem = {
  url: string;
  type?: "image" | "video";
  thumbnailUrl?: string;
};

export type SponsoredAd = {
  _id: string;
  _feedKey?: string;
  feedItemType: "sponsored_ad";
  businessName: string;
  businessLogo?: string;
  isVerified?: boolean;
  label: "Sponsored" | "Promoted";
  mediaType: string;
  media: AdMediaItem[];
  caption?: string;
  ctaType: string;
  ctaLabel?: string;
  ctaUrl?: string;
  productId?: string;
  likeCount?: number;
  commentCount?: number;
};

export type FeedItem = Record<string, unknown> & {
  _id?: string;
  _feedKey?: string;
  feedItemType?: string;
};

export type AdBudgetPlan = {
  id: string;
  name: string;
  minBudget: number;
};

export type AdsConfig = {
  budgetPlans?: AdBudgetPlan[];
};

export type AdvertiserSummary = {
  activeCampaigns?: number;
  totalSpend?: number;
};

export type AdCampaign = {
  _id: string;
  name?: string;
  status?: string;
  budgetTotal?: number;
  impressionsDelivered?: number;
};

export type CreateCampaignResponse = {
  campaign: { _id: string };
};

export function isSponsoredAd(item: FeedItem): boolean {
  return (
    item.feedItemType === "sponsored_ad" ||
    String(item._feedKey || "").startsWith("ad-")
  );
}
