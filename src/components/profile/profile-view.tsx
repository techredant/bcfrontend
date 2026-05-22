"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { Pencil } from "lucide-react";
import { apiGet } from "@/lib/api";
import { API_PUBLIC_URL } from "@/constants/api";
import { formatNickHandle } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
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

export function ProfileView({ clerkId, isOwnProfile }: ProfileViewProps) {
  const { getToken, userId: meId } = useAuth();
  const setUserDetails = useUserStore((s) => s.setUserDetails);
  const storeUser = useUserStore((s) => s.userDetails);
  const { refreshUser } = useAppUser();
  const [user, setUser] = useState<AppUser | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [isFollowing, setIsFollowing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [followLoading, setFollowLoading] = useState(false);
  const [editOpen, setEditOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getToken();
      const userData = await apiGet<AppUser>(`/api/users/${clerkId}`, token);
      setUser(userData);
      if (isOwnProfile) {
        setUserDetails(userData);
      }

      if (meId && !isOwnProfile) {
        const myState = await apiGet<{ following?: string[] }>(
          `/api/users/${meId}/follow-state`,
          token,
        );
        setIsFollowing((myState.following ?? []).includes(clerkId));
      }

      const feed = await apiGet<Post[]>(`/api/posts/${clerkId}`, token);
      setPosts(Array.isArray(feed) ? feed : []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [clerkId, getToken, meId, isOwnProfile, setUserDetails]);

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
      void load();
    } catch (err) {
      console.error(err);
    } finally {
      setFollowLoading(false);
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
  const avatarSrc = accountImage(displayUser, null);
  const profileUpdatePending =
    isOwnProfile && isProfileUpdatePending(displayUser);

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
      <div className="relative h-48 bg-gradient-to-br from-primary/30 via-violet-900/20 to-background" />
      <div className="px-4 pb-4">
        <div className="-mt-16 flex items-end justify-between">
          <div className="relative">
            <Avatar className="h-32 w-32 border-4 border-background">
              <AvatarImage src={avatarSrc} />
              <AvatarFallback className="text-2xl">
                {name[0]?.toUpperCase() ?? "?"}
              </AvatarFallback>
            </Avatar>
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
            onExpired={() => {
              void refreshUser();
              void load();
            }}
          />
        ) : null}
        <div className="mt-3">
          <div className="flex items-center gap-1">
            <h1 className="text-xl font-bold">{name}</h1>
            {displayUser.isVerified && <VerifiedBadge />}
          </div>
          {displayUser.nickName && (
            <p className="text-muted-foreground">
              {formatNickHandle(displayUser.nickName)}
            </p>
          )}
          <div className="mt-3 flex gap-4 text-sm">
            <span>
              <strong>{displayUser.following?.length ?? 0}</strong>{" "}
              <span className="text-muted-foreground">Following</span>
            </span>
            <span>
              <strong>{displayUser.followers?.length ?? 0}</strong>{" "}
              <span className="text-muted-foreground">Followers</span>
            </span>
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
          <button
            type="button"
            className="flex-1 border-b-2 border-primary py-4 text-center font-bold"
          >
            Posts
          </button>
        </nav>
      </div>
      {posts.length === 0 ? (
        <p className="py-12 text-center text-muted-foreground">No posts yet</p>
      ) : (
        posts.map((post) => <PostCard key={post._id} post={post} />)
      )}
    </>
  );
}
