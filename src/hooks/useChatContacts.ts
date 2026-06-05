"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/providers/auth-provider";
import { fetchMembersBundle, getMembersBundleCached } from "@/lib/members-bundle";
import { useUserStore } from "@/stores/userStore";
import type { AppUser } from "@/types/user";

type FollowState = {
  following: string[];
  followers: string[];
};

export function useChatContacts() {
  const { getToken, userId } = useAuth();
  const myId = useUserStore((s) => s.userDetails?.clerkId) ?? userId ?? "";
  const [following, setFollowing] = useState<AppUser[]>([]);
  const [followers, setFollowers] = useState<AppUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const applyBundle = useCallback((bundle: Awaited<ReturnType<typeof fetchMembersBundle>>) => {
    const byId = new Map(bundle.members.map((u) => [u.clerkId, u]));
    const followingIds = (bundle.following ?? []).filter((id) => id !== myId);
    const followerIds = (bundle.followers ?? []).filter((id) => id !== myId);
    setFollowing(
      followingIds
        .map((id) => byId.get(id))
        .filter((u): u is AppUser => Boolean(u)),
    );
    setFollowers(
      followerIds
        .map((id) => byId.get(id))
        .filter((u): u is AppUser => Boolean(u)),
    );
  }, [myId]);

  const load = useCallback(async () => {
    if (!myId) return;
    setError(null);

    const cached = getMembersBundleCached(myId);
    if (cached) {
      applyBundle(cached);
      setLoading(false);
    } else {
      setLoading(true);
    }

    try {
      const bundle = await fetchMembersBundle(myId, getToken);
      applyBundle(bundle);
    } catch (err) {
      console.error(err);
      setError("Could not load contacts");
      if (!cached) {
        setFollowing([]);
        setFollowers([]);
      }
    } finally {
      setLoading(false);
    }
  }, [getToken, myId, applyBundle]);

  useEffect(() => {
    void load();
  }, [load]);

  return { following, followers, loading, error, refresh: load, myId };
}
