import { apiGet } from "@/lib/api";
import { CACHE_TTL, fetchWithCache, getCached } from "@/lib/stale-fetch";
import type { AppUser } from "@/types/user";

export type MembersBundle = {
  members: AppUser[];
  following: string[];
  followers?: string[];
};

export function getMembersBundleCached(myId: string): MembersBundle | undefined {
  return getCached<MembersBundle>(`members:${myId}`, CACHE_TTL.members);
}

export async function fetchMembersBundle(
  myId: string,
  getToken: () => Promise<string | null>,
  options?: { force?: boolean },
): Promise<MembersBundle> {
  return fetchWithCache(
    `members:${myId}`,
    async () => {
      const token = await getToken();
      const [usersRes, stateRes] = await Promise.all([
        apiGet<{ users?: AppUser[] }>(`/api/users?clerkId=${myId}`, token),
        apiGet<{ following?: string[]; followers?: string[] }>(
          `/api/users/${myId}/follow-state`,
          token,
        ),
      ]);
      return {
        members: usersRes.users ?? [],
        following: stateRes.following ?? [],
        followers: stateRes.followers ?? [],
      };
    },
    { ttl: CACHE_TTL.members, force: options?.force },
  );
}
