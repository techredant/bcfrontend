import { apiGet } from "@/lib/api";
import { CACHE_TTL, fetchWithCache, getCached, peekCached, setCached } from "@/lib/stale-fetch";
import type { AppUser } from "@/types/user";

export type MembersBundle = {
  members: AppUser[];
  following: string[];
  followers?: string[];
};

export function getMembersBundleCached(myId: string): MembersBundle | undefined {
  return getCached<MembersBundle>(`members:${myId}`, CACHE_TTL.members);
}

/** Live upsert for socket member:joined / member:updated. */
export function upsertMemberInCache(
  myId: string,
  member: AppUser,
): MembersBundle | undefined {
  if (!myId || !member?.clerkId) return undefined;
  const key = `members:${myId}`;
  const existing = peekCached<MembersBundle>(key);
  if (!existing) return undefined;
  const members = [
    member,
    ...existing.members.filter((m) => m.clerkId !== member.clerkId),
  ];
  const next = { ...existing, members };
  setCached(key, next);
  return next;
}

/** Live remove for socket member:left (account deleted / deactivated). */
export function removeMemberFromCache(
  myId: string,
  leftClerkId: string,
): MembersBundle | undefined {
  if (!myId || !leftClerkId) return undefined;
  const key = `members:${myId}`;
  const existing = peekCached<MembersBundle>(key);
  if (!existing) return undefined;
  const members = existing.members.filter((m) => m.clerkId !== leftClerkId);
  if (members.length === existing.members.length) return existing;
  const following = (existing.following || []).filter((id) => id !== leftClerkId);
  const followers = (existing.followers || []).filter((id) => id !== leftClerkId);
  const next = { ...existing, members, following, followers };
  setCached(key, next);
  return next;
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
        apiGet<{
          following?: string[];
          followers?: string[];
          followersCount?: number;
        }>(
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
