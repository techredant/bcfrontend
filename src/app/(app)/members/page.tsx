"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/providers/auth-provider";
import {
  fetchMembersBundle,
  getMembersBundleCached,
} from "@/lib/members-bundle";
import { MEMBER_LEFT_EVENT, MEMBER_UPSERT_EVENT } from "@/hooks/useSocket";
import { API_PUBLIC_URL } from "@/constants/api";
import { formatNickHandle } from "@/lib/utils";
import { useUserStore } from "@/stores/userStore";
import { PresenceAvatar } from "@/components/presence/presence-avatar";
import { Button } from "@/components/ui/button";
import { VerifiedBadge } from "@/components/shared/VerifiedBadge";
import { ProfileLink } from "@/components/profile/profile-link";
import { profileSeedFrom } from "@/lib/profile-cache";
import type { AppUser } from "@/types/user";

type FilterKey = "all" | "following" | "discover";

export default function MembersPage() {
  const { getToken, userId } = useAuth();
  const myId = useUserStore((s) => s.userDetails?.clerkId) ?? userId;
  const [members, setMembers] = useState<AppUser[]>([]);
  const [following, setFollowing] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterKey>("all");
  const [loading, setLoading] = useState(true);
  const [followBusy, setFollowBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!myId) return;

    const cached = getMembersBundleCached(myId);
    if (cached) {
      setMembers(cached.members);
      setFollowing(cached.following);
      setLoading(false);
    } else {
      setLoading(true);
    }

    try {
      const bundle = await fetchMembersBundle(myId, getToken);
      setMembers(bundle.members);
      setFollowing(bundle.following);
    } catch (err) {
      console.error(err);
      if (!cached) setMembers([]);
    } finally {
      setLoading(false);
    }
  }, [getToken, myId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const onUpsert = (event: Event) => {
      const member = (event as CustomEvent<AppUser>).detail;
      if (!member?.clerkId) return;
      setMembers((prev) => [
        member,
        ...prev.filter((m) => m.clerkId !== member.clerkId),
      ]);
    };
    const onLeft = (event: Event) => {
      const leftId = (event as CustomEvent<{ clerkId?: string }>).detail?.clerkId;
      if (!leftId) return;
      setMembers((prev) => prev.filter((m) => m.clerkId !== leftId));
      setFollowing((prev) => prev.filter((id) => id !== leftId));
    };
    window.addEventListener(MEMBER_UPSERT_EVENT, onUpsert);
    window.addEventListener(MEMBER_LEFT_EVENT, onLeft);
    return () => {
      window.removeEventListener(MEMBER_UPSERT_EVENT, onUpsert);
      window.removeEventListener(MEMBER_LEFT_EVENT, onLeft);
    };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return members.filter((m) => {
      const id = m.clerkId ?? "";
      const isFollowingUser = following.includes(id);
      if (filter === "following" && !isFollowingUser) return false;
      if (filter === "discover" && isFollowingUser) return false;
      if (!q) return true;
      const name =
        `${m.firstName ?? ""} ${m.lastName ?? ""} ${m.nickName ?? ""} ${m.companyName ?? ""}`.toLowerCase();
      return name.includes(q);
    });
  }, [members, following, search, filter]);

  const sortedMembers = useMemo(() => {
    if (!myId) return filtered;
    return [...filtered].sort((a, b) => {
      if (a.clerkId === myId) return -1;
      if (b.clerkId === myId) return 1;
      return 0;
    });
  }, [filtered, myId]);

  const toggleFollow = async (targetId: string) => {
    if (!myId) return;
    setFollowBusy(targetId);
    const isFollowing = following.includes(targetId);
    const action = isFollowing ? "unfollow" : "follow";
    setFollowing((prev) =>
      isFollowing ? prev.filter((id) => id !== targetId) : [...prev, targetId],
    );
    try {
      const token = await getToken();
      await fetch(
        `${API_PUBLIC_URL}/api/users/${myId}/follow-action/${targetId}?action=${action}`,
        {
          method: "POST",
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        },
      );
    } catch (err) {
      console.error(err);
      setFollowing((prev) =>
        isFollowing ? [...prev, targetId] : prev.filter((id) => id !== targetId),
      );
    } finally {
      setFollowBusy(null);
    }
  };

  const tabs: { key: FilterKey; label: string }[] = [
    { key: "all", label: "All" },
    { key: "following", label: "Following" },
    { key: "discover", label: "Discover" },
  ];

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-border bg-background/80 backdrop-blur-md">
        <div className="flex items-start justify-between gap-3 px-4 py-3">
          <div>
            <h1 className="text-xl font-bold">Members</h1>
            <p className="text-sm text-muted-foreground">
              Find and follow people in Broadcast
            </p>
          </div>
          {!loading && (
            <p className="shrink-0 pt-0.5 text-sm font-semibold tabular-nums text-muted-foreground">
              {members.length} {members.length === 1 ? "member" : "members"}
            </p>
          )}
        </div>
      </header>

      <div className="px-4 py-3">
        <input
          type="search"
          placeholder="Search members"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full rounded-full border border-border bg-muted px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring"
        />
        <div className="mt-3 flex gap-2">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setFilter(t.key)}
              className={`rounded-full px-4 py-1.5 text-sm font-bold transition-colors ${
                filter === t.key
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:bg-accent"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <p className="p-8 text-center text-muted-foreground">Loading members…</p>
      ) : sortedMembers.length === 0 ? (
        <p className="p-8 text-center text-muted-foreground">No members found.</p>
      ) : (
        <ul>
          {sortedMembers.map((m) => {
            const id = m.clerkId ?? "";
            const isMe = id === myId;
            const isFollowing = following.includes(id);
            const name =
              `${m.firstName ?? ""} ${m.lastName ?? ""}`.trim() ||
              m.companyName ||
              m.nickName ||
              "Member";

            return (
              <li
                key={id}
                className="flex items-center gap-3 px-4 py-3"
              >
                <ProfileLink
                  userId={id}
                  seed={profileSeedFrom(m)}
                  className="shrink-0"
                >
                  <PresenceAvatar
                    userId={id}
                    size={44}
                    image={m.image}
                    fallback={name}
                    verified={m.isVerified}
                  />
                </ProfileLink>
                <div className="min-w-0 flex-1">
                  <ProfileLink
                    userId={id}
                    seed={profileSeedFrom(m)}
                    className="flex items-center gap-1 font-semibold hover:underline"
                  >
                    {name}
                    {m.isVerified && <VerifiedBadge size={14} />}
                  </ProfileLink>
                  {m.nickName && (
                    <p className="text-sm text-muted-foreground">
                      {formatNickHandle(m.nickName)}
                    </p>
                  )}
                </div>
                {isMe ? (
                  <span className="shrink-0 text-sm font-semibold text-primary">
                    You
                  </span>
                ) : id ? (
                  <Button
                    size="sm"
                    variant={isFollowing ? "outline" : "default"}
                    disabled={followBusy === id}
                    onClick={() => void toggleFollow(id)}
                    className="rounded-full font-bold"
                  >
                    {isFollowing ? "Following" : "Follow"}
                  </Button>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
