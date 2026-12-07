import { apiGet } from "@/lib/api";
import {
  CACHE_TTL,
  fetchWithCache,
  getCached,
  peekCached,
  setCached,
} from "@/lib/stale-fetch";
import type { AppUser } from "@/types/user";
import type { Post } from "@/types/post";

export function getProfileCached(clerkId: string): AppUser | undefined {
  return getCached<AppUser>(`profile:${clerkId}`, CACHE_TTL.profile);
}

function profilePostsKey(clerkId: string, viewerId?: string | null): string {
  return `profile-posts:${clerkId}:${viewerId || ""}`;
}

export function getProfilePostsCached(
  clerkId: string,
  viewerId?: string | null,
): Post[] | undefined {
  return getCached<Post[]>(
    profilePostsKey(clerkId, viewerId),
    CACHE_TTL.profilePosts,
  );
}

export type ProfileSeed = {
  clerkId: string;
  firstName?: string;
  lastName?: string;
  nickName?: string;
  image?: string;
  companyName?: string;
  isVerified?: boolean;
  accountType?: string;
};

/**
 * Partial user for painting a profile header before the real fetch lands. Kept on
 * its own key so fetchProfileUser never serves it in place of a complete profile.
 */
export function seedProfile(seed: ProfileSeed): void {
  if (!seed.clerkId) return;
  const accountType =
    seed.accountType ??
    (seed.firstName || seed.lastName ? "Personal Account" : undefined);
  setCached<AppUser>(`profile-seed:${seed.clerkId}`, { ...seed, accountType });
}

/** Read without a TTL — a stale name and avatar still beat an empty skeleton. */
export function getProfileSeed(clerkId: string): AppUser | undefined {
  return peekCached<AppUser>(`profile-seed:${clerkId}`);
}

/** Narrows a post author or member row down to the fields the header paints. */
export function profileSeedFrom(
  user: Partial<ProfileSeed> | null | undefined,
): Omit<ProfileSeed, "clerkId"> | null {
  if (!user) return null;
  return {
    firstName: user.firstName,
    lastName: user.lastName,
    nickName: user.nickName,
    image: user.image,
    companyName: user.companyName,
    isVerified: user.isVerified,
    accountType: user.accountType,
  };
}

export async function fetchProfileUser(
  clerkId: string,
  getToken: () => Promise<string | null>,
  options?: { force?: boolean },
): Promise<AppUser> {
  return fetchWithCache(
    `profile:${clerkId}`,
    async () => {
      const token = await getToken();
      return apiGet<AppUser>(`/api/users/${clerkId}?includeGraph=1`, token);
    },
    { ttl: CACHE_TTL.profile, force: options?.force },
  );
}

export async function fetchProfilePosts(
  clerkId: string,
  getToken: () => Promise<string | null>,
  options?: { force?: boolean; viewerId?: string | null },
): Promise<Post[]> {
  return fetchWithCache(
    profilePostsKey(clerkId, options?.viewerId),
    async () => {
      const token = await getToken();
      const params = new URLSearchParams();
      if (options?.viewerId) params.set("viewerId", options.viewerId);
      const qs = params.toString();
      const feed = await apiGet<Post[] | { posts?: Post[] }>(
        `/api/posts/${clerkId}${qs ? `?${qs}` : ""}`,
        token,
      );
      const list = Array.isArray(feed)
        ? feed
        : Array.isArray(feed?.posts)
          ? feed.posts
          : [];
      return list.filter((post) => !post.groupId);
    },
    { ttl: CACHE_TTL.profilePosts, force: options?.force },
  );
}
