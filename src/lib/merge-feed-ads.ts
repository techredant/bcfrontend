import type { FeedItem, SponsoredAd } from "@/types/ads";
import { isSponsoredAd } from "@/types/ads";

export function mergeFeedWithAds(
  posts: FeedItem[],
  ads: SponsoredAd[],
  interval = 6,
): FeedItem[] {
  if (!ads.length || !posts.length) return posts;

  const queue = [...ads];
  const result: FeedItem[] = [];
  let adIndex = 0;
  let organicSince = 0;

  for (const item of posts) {
    if (isSponsoredAd(item)) {
      result.push(item);
      continue;
    }
    result.push(item);
    organicSince += 1;
    if (organicSince >= interval && adIndex < queue.length) {
      const ad = queue[adIndex];
      result.push({
        ...ad,
        feedItemType: "sponsored_ad",
        _feedKey: `ad-${ad._id}`,
      } as FeedItem);
      adIndex += 1;
      organicSince = 0;
    }
  }
  return result;
}
