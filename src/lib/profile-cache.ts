import { apiGet } from "@/lib/api";
import { CACHE_TTL, fetchWithCache, getCached } from "@/lib/stale-fetch";
import type { AppUser } from "@/types/user";
import type { Post } from "@/types/post";

export function getProfileCached(clerkId: string): AppUser | undefined {
  return getCached<AppUser>(`profile:${clerkId}`, CACHE_TTL.profile);
}

export function getProfilePostsCached(clerkId: string): Post[] | undefined {
  return getCached<Post[]>(`profile-posts:${clerkId}`, CACHE_TTL.profilePosts);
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
    `profile-posts:${clerkId}:${options?.viewerId || ""}`,
    async () => {
      const token = await getToken();
      const params = new URLSearchParams();
      if (options?.viewerId) params.set("viewerId", options.viewerId);
      const qs = params.toString();
      const feed = await apiGet<Post[] | { posts?: Post[] }>(
        `/api/posts/${clerkId}${qs ? `?${qs}` : ""}`,
        token,
      );
      if (Array.isArray(feed)) return feed;
      return Array.isArray(feed?.posts) ? feed.posts : [];
    },
    { ttl: CACHE_TTL.profilePosts, force: options?.force },
  );
}
