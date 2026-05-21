"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { apiGet } from "@/lib/api";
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

  const load = useCallback(async () => {
    if (!myId) return;
    setLoading(true);
    setError(null);
    try {
      const token = await getToken();
      const [state, usersRes] = await Promise.all([
        apiGet<FollowState>(`/api/users/${myId}/follow-state`, token),
        apiGet<{ users?: AppUser[] }>(`/api/users?clerkId=${myId}`, token),
      ]);

      const users = usersRes.users ?? [];
      const byId = new Map(users.map((u) => [u.clerkId, u]));

      const followingIds = (state.following ?? []).filter((id) => id !== myId);
      const followerIds = (state.followers ?? []).filter((id) => id !== myId);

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
    } catch (err) {
      console.error(err);
      setError("Could not load contacts");
      setFollowing([]);
      setFollowers([]);
    } finally {
      setLoading(false);
    }
  }, [getToken, myId]);

  useEffect(() => {
    void load();
  }, [load]);

  return { following, followers, loading, error, refresh: load, myId };
}
