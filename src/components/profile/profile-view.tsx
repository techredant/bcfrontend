"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/providers/auth-provider";
import { Pencil } from "lucide-react";
import {
  fetchMembersBundle,
  getMembersBundleCached,
} from "@/lib/members-bundle";
import {
  fetchProfilePosts,
  fetchProfileUser,
  getProfileCached,
  getProfilePostsCached,
} from "@/lib/profile-cache";
import { API_PUBLIC_URL } from "@/constants/api";
import { formatNickHandle } from "@/lib/utils";
import {
  PresenceAvatar,
  PresenceAudioLabel,
  PresenceLiveLabel,
} from "@/components/presence/presence-avatar";
import { Button } from "@/components/ui/button";
import { VerifiedBadge } from "@/components/shared/VerifiedBadge";
import { PostCard } from "@/components/feed/post-card";
import type { AppUser } from "@/types/user";
import type { Post } from "@/types/post";
import { Skeleton } from "@/components/ui/skeleton";
import { useUserStore } from "@/stores/userStore";
import { useAppUser } from "@/hooks/useAppUser";
import { accountImage } from "@/lib/account-display";
import { isProfileUpdatePending } from "@/lib/profile-update";
import { EditProfileDialog } from "@/components/profile/edit-profile-dialog";
import { ProfileUpdateCountdown } from "@/components/profile/profile-update-countdown";

type ProfileViewProps = {
  clerkId: string;
  isOwnProfile?: boolean;
};

type ProfileTab = "posts" | "following" | "followers";

function displayName(user: AppUser) {
  const full = `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim();
  return full || user.companyName || user.nickName || "Member";
}

export function ProfileView({ clerkId, isOwnProfile }: ProfileViewProps) {
  const { getToken, userId: meId } = useAuth();
  const setUserDetails = useUserStore((s) => s.setUserDetails);
  const storeUser = useUserStore((s) => s.userDetails);
  const { refreshUser } = useAppUser();
  const [user, setUser] = useState<AppUser | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [members, setMembers] = useState<AppUser[]>([]);
  const [myFollowing, setMyFollowing] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<ProfileTab>("posts");
  const [isFollowing, setIsFollowing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [followLoading, setFollowLoading] = useState(false);
  const [followBusy, setFollowBusy] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);

  const load = useCallback(async () => {
    const requesterId = meId ?? clerkId;

    if (isOwnProfile && storeUser?.clerkId === clerkId) {
      setUser(storeUser);
      setLoading(false);
    } else {
      const cachedUser = getProfileCached(clerkId);
      if (cachedUser) {
        setUser(cachedUser);
        setLoading(false);
      } else {
        setLoading(true);
      }
    }

    const cachedPosts = getProfilePostsCached(clerkId);
    if (cachedPosts) setPosts(cachedPosts);

    if (requesterId) {
      const cachedMembers = getMembersBundleCached(requesterId);
      if (cachedMembers) {
        setMembers(cachedMembers.members);
        setMyFollowing(cachedMembers.following);
        if (meId && !isOwnProfile) {
          setIsFollowing(cachedMembers.following.includes(clerkId));
        }
      }
    }

    try {
      const userPromise =
        isOwnProfile && storeUser?.clerkId === clerkId
          ? Promise.resolve(storeUser)
          : fetchProfileUser(clerkId, getToken);

      const postsPromise = fetchProfilePosts(clerkId, getToken, {
        viewerId: meId ?? clerkId,
      });
      const membersPromise = requesterId
        ? fetchMembersBundle(requesterId, getToken)
        : Promise.resolve({ members: [], following: [] as string[] });

      const [userData, feed, bundle] = await Promise.all([
        userPromise,
        postsPromise,
        membersPromise,
      ]);

      setUser(userData);
      if (isOwnProfile) setUserDetails(userData);
      setPosts(feed);
      setMembers(bundle.members);
      setMyFollowing(bundle.following);
      if (meId && !isOwnProfile) {
        setIsFollowing(bundle.following.includes(clerkId));
      }
    } catch (err) {
      console.error(err);
      if (!getProfileCached(clerkId) && !(isOwnProfile && storeUser)) {
        setUser(null);
      }
    } finally {
      setLoading(false);
    }
  }, [
    clerkId,
    getToken,
    meId,
    isOwnProfile,
    setUserDetails,
    storeUser,
  ]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleFollow = async () => {
    if (!meId || isOwnProfile) return;
    setFollowLoading(true);
    const action = isFollowing ? "unfollow" : "follow";
    try {
      const token = await getToken();
      await fetch(
        `${API_PUBLIC_URL}/api/users/${meId}/follow-action/${clerkId}?action=${action}`,
        {
          method: "POST",
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        },
      );
      setIsFollowing(!isFollowing);
      setMyFollowing((prev) =>
        isFollowing ? prev.filter((id) => id !== clerkId) : [...prev, clerkId],
      );
      void load();
    } catch (err) {
      console.error(err);
    } finally {
      setFollowLoading(false);
    }
  };

  const toggleMemberFollow = async (targetId: string) => {
    if (!meId || targetId === meId) return;
    setFollowBusy(targetId);
    const alreadyFollowing = myFollowing.includes(targetId);
    const action = alreadyFollowing ? "unfollow" : "follow";

    setMyFollowing((prev) =>
      alreadyFollowing
        ? prev.filter((id) => id !== targetId)
        : [...prev, targetId],
    );

    try {
      const token = await getToken();
      await fetch(
        `${API_PUBLIC_URL}/api/users/${meId}/follow-action/${targetId}?action=${action}`,
        {
          method: "POST",
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        },
      );
      if (targetId === clerkId) setIsFollowing(!alreadyFollowing);
    } catch (err) {
      console.error(err);
      setMyFollowing((prev) =>
        alreadyFollowing
          ? [...prev, targetId]
          : prev.filter((id) => id !== targetId),
      );
    } finally {
      setFollowBusy(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4 p-4">
        <Skeleton className="h-32 w-full rounded-xl" />
        <Skeleton className="h-20 w-full" />
      </div>
    );
  }

  if (!user) {
    return (
      <p className="p-8 text-center text-muted-foreground">Profile not found</p>
    );
  }

  const displayUser =
    isOwnProfile && storeUser?.clerkId === clerkId ? storeUser : user;
  const isPersonal = displayUser.accountType === "Personal Account";
  const name = isPersonal
    ? `${displayUser.firstName ?? ""} ${displayUser.lastName ?? ""}`.trim() ||
      "Member"
    : displayUser.companyName || "Member";
  const avatarSrc = accountImage(
    displayUser,
    null,
    isOwnProfile ? (meId ?? clerkId) : undefined,
  );
  const profileUpdatePending =
    isOwnProfile && isProfileUpdatePending(displayUser);
  const followers = displayUser.followers ?? [];
  const following = displayUser.following ?? [];
  const memberById = new Map(members.map((member) => [member.clerkId, member]));
  const followersList = followers
    .map((id) => memberById.get(id))
    .filter((member): member is AppUser => Boolean(member));
  const followingList = following
    .map((id) => memberById.get(id))
    .filter((member): member is AppUser => Boolean(member));
  const tabs: { key: ProfileTab; label: string; count: number }[] = [
    { key: "posts", label: "Posts", count: posts.length },
    { key: "following", label: "Following", count: following.length },
    { key: "followers", label: "Followers", count: followers.length },
  ];
  const tabUsers = activeTab === "following" ? followingList : followersList;

  return (
    <>
      {isOwnProfile && (
        <EditProfileDialog
          open={editOpen}
          onOpenChange={setEditOpen}
          userDetails={displayUser}
          onUpdated={(saved) => {
            setUser(saved);
            setUserDetails(saved);
          }}
        />
      )}
      <div className="relative h-48 bg-linear-to-br from-primary/30 via-violet-900/20 to-background" />
      <div className="px-4 pb-4">
        <div className="-mt-16 flex items-end justify-between">
          <div className="relative">
            <PresenceAvatar
              userId={clerkId}
              size={128}
              image={avatarSrc}
              fallback={name}
              verified={displayUser.isVerified}
            />
            {profileUpdatePending ? (
              <span
                className="absolute bottom-1 right-1 flex h-7 w-7 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground"
                title="Profile update scheduled"
              >
                ⏱
              </span>
            ) : null}
          </div>
          <div className="flex gap-2">
            {isOwnProfile ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setEditOpen(true)}
              >
                <Pencil className="h-4 w-4" />
                {profileUpdatePending ? "View update" : "Edit profile"}
              </Button>
            ) : (
              <Button
                variant={isFollowing ? "outline" : "default"}
                onClick={handleFollow}
                disabled={followLoading}
              >
                {isFollowing ? "Following" : "Follow"}
              </Button>
            )}
          </div>
        </div>
        {isOwnProfile ? (
          <ProfileUpdateCountdown
            user={displayUser}
            isBusiness={!isPersonal}
            onExpired={() => {
              void refreshUser();
              void load();
            }}
          />
        ) : null}
        <div className="mt-3">
          <div className="flex flex-wrap items-center gap-x-1 gap-y-0.5">
            <h1 className="text-xl font-bold">{name}</h1>
            <PresenceLiveLabel userId={clerkId} />
            <PresenceAudioLabel userId={clerkId} />
            {displayUser.isVerified && <VerifiedBadge />}
          </div>
          {displayUser.nickName && (
            <p className="text-muted-foreground">
              {formatNickHandle(displayUser.nickName)}
            </p>
          )}
          <div className="mt-3 flex gap-4 text-sm">
            <button
              type="button"
              onClick={() => setActiveTab("following")}
              className="text-left hover:opacity-80"
            >
              <strong>{following.length}</strong>{" "}
              <span className="text-muted-foreground">Following</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("followers")}
              className="text-left hover:opacity-80"
            >
              <strong>{followers.length}</strong>{" "}
              <span className="text-muted-foreground">Followers</span>
            </button>
          </div>
          {(displayUser.county || displayUser.ward) && (
            <p className="mt-2 text-sm text-muted-foreground">
              {[displayUser.ward, displayUser.constituency, displayUser.county]
                .filter(Boolean)
                .join(" · ")}
            </p>
          )}
        </div>
      </div>
      <div className="border-b border-border">
        <nav className="flex">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`flex-1 border-b-2 py-3 text-center transition-colors ${
                activeTab === tab.key
                  ? "border-primary text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              <span className="block text-sm font-extrabold">{tab.count}</span>
              <span className="text-xs font-semibold">{tab.label}</span>
            </button>
          ))}
        </nav>
      </div>
      {activeTab === "posts" ? (
        posts.length === 0 ? (
        <p className="py-12 text-center text-muted-foreground">No posts yet</p>
      ) : (
        posts.map((post) => (
          <PostCard key={post._id} post={post} allPosts={posts} />
        ))
        )
      ) : tabUsers.length === 0 ? (
        <p className="py-12 text-center text-muted-foreground">
          {activeTab === "followers"
            ? "No followers yet"
            : "Not following anyone yet"}
        </p>
      ) : (
        <>
          <p className="px-4 py-3 text-sm text-muted-foreground">
            {tabUsers.length} {tabUsers.length === 1 ? "person" : "people"} ·{" "}
            {activeTab}
          </p>
          <ul className="divide-y divide-border">
            {tabUsers.map((member) => {
              const id = member.clerkId;
              const isMe = id === meId;
              const memberName = displayName(member);
              const memberImage = accountImage(member, null);
              const memberFollowing = myFollowing.includes(id);

              return (
                <li key={id} className="flex items-center gap-3 px-4 py-3">
                  <Link href={`/profile/${id}`} className="shrink-0">
                    <PresenceAvatar
                      userId={id}
                      size={48}
                      image={memberImage}
                      fallback={memberName}
                      verified={member.isVerified}
                    />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/profile/${id}`}
                      className="flex items-center gap-1 font-semibold hover:underline"
                    >
                      <span className="truncate">{memberName}</span>
                      {member.isVerified && <VerifiedBadge size={14} />}
                    </Link>
                    {member.nickName ? (
                      <p className="truncate text-sm text-muted-foreground">
                        {formatNickHandle(member.nickName)}
                      </p>
                    ) : null}
                    {member.companyName && member.firstName ? (
                      <p className="truncate text-sm text-muted-foreground">
                        {member.companyName}
                      </p>
                    ) : null}
                  </div>
                  {isMe ? (
                    <span className="rounded-full bg-muted px-3 py-1.5 text-xs font-bold text-muted-foreground">
                      You
                    </span>
                  ) : (
                    <Button
                      size="sm"
                      variant={memberFollowing ? "outline" : "default"}
                      disabled={followBusy === id}
                      onClick={() => void toggleMemberFollow(id)}
                      className="rounded-full font-bold"
                    >
                      {memberFollowing ? "Following" : "Follow"}
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </>
  );
}
