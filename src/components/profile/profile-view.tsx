"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useChatContext } from "stream-chat-react";
import { useAuth } from "@/providers/auth-provider";
import { ImagePlus, Pencil, Phone, Video } from "lucide-react";
import { toast } from "sonner";
import axios from "axios";
import { api } from "@/lib/api";
import { uploadMediaFile } from "@/lib/media-upload";
import { MediaEditorDialog } from "@/components/media/media-editor-dialog";
import {
  fetchMembersBundle,
  getMembersBundleCached,
} from "@/lib/members-bundle";
import {
  fetchProfilePosts,
  fetchProfileUser,
  getProfileCached,
  getProfilePostsCached,
  getProfileSeed,
  profileSeedFrom,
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
import { ProfileLink } from "@/components/profile/profile-link";
import { ProfileUpdateCountdown } from "@/components/profile/profile-update-countdown";
import { startDirectChat } from "@/lib/start-chat";
import { streamVideoCallId } from "@/lib/call-display";
import {
  blockUser,
  callAvailabilityLabel,
  createCallRequest,
  fetchGraph,
  fetchRelationship,
  type GraphUser,
  type RelationshipDto,
} from "@/lib/relationship-api";

type ProfileViewProps = {
  clerkId: string;
  isOwnProfile?: boolean;
};

type ProfileTab = "posts" | "saved" | "following" | "followers" | "connections";
type GraphTab = "following" | "followers" | "connections";

function displayName(user: AppUser) {
  const full = `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim();
  return full || user.companyName || user.nickName || "Member";
}

function graphUserToAppUser(user: GraphUser): AppUser {
  return {
    clerkId: user.clerkId,
    firstName: user.firstName,
    lastName: user.lastName,
    nickName: user.nickName,
    companyName: user.companyName,
    image: user.image,
    isVerified: user.isVerified,
  };
}

export function ProfileView({ clerkId, isOwnProfile }: ProfileViewProps) {
  const { getToken, userId: meId } = useAuth();
  const router = useRouter();
  const { client: chatClient } = useChatContext();
  const setUserDetails = useUserStore((s) => s.setUserDetails);
  const storeUser = useUserStore((s) => s.userDetails);
  const { refreshUser } = useAppUser();
  const [user, setUser] = useState<AppUser | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [savedPosts, setSavedPosts] = useState<Post[]>([]);
  const [savedLoading, setSavedLoading] = useState(false);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const [members, setMembers] = useState<AppUser[]>([]);
  const [myFollowing, setMyFollowing] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<ProfileTab>("posts");
  const [isFollowing, setIsFollowing] = useState(false);
  /** Gates the header only. Posts and the graph tabs fill in on their own. */
  const [loading, setLoading] = useState(true);
  const [postsLoading, setPostsLoading] = useState(true);
  const [followLoading, setFollowLoading] = useState(false);
  const [followBusy, setFollowBusy] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [relationship, setRelationship] = useState<RelationshipDto | null>(null);
  const [relBusy, setRelBusy] = useState(false);
  const [callBusy, setCallBusy] = useState(false);
  const [graphUsers, setGraphUsers] = useState<Partial<Record<GraphTab, AppUser[]>>>({});
  const [graphLoading, setGraphLoading] = useState<Partial<Record<GraphTab, boolean>>>({});
  const graphUsersRef = useRef(graphUsers);
  graphUsersRef.current = graphUsers;
  const graphInFlight = useRef<Partial<Record<GraphTab, Promise<void>>>>({});
  const clerkIdRef = useRef(clerkId);
  clerkIdRef.current = clerkId;

  const load = useCallback(async () => {
    const requesterId = meId ?? clerkId;
    const viewerId = meId ?? clerkId;
    const ownStoreUser =
      isOwnProfile && storeUser?.clerkId === clerkId ? storeUser : null;

    // Paint from anything already on hand — a cached profile, or the partial
    // author a feed or member list seeded on the way in.
    const known =
      ownStoreUser ?? getProfileCached(clerkId) ?? getProfileSeed(clerkId);
    if (known) {
      setUser(known);
      setLoading(false);
    } else {
      setLoading(true);
    }

    const cachedPosts = getProfilePostsCached(clerkId, viewerId);
    if (cachedPosts) {
      setPosts(cachedPosts);
      setPostsLoading(false);
    } else {
      setPostsLoading(true);
    }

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

    // Each request updates its own slice. The header must never wait on the
    // member directory or the relationship lookup to render a name and avatar.
    const userTask = (
      ownStoreUser
        ? Promise.resolve(ownStoreUser)
        : fetchProfileUser(clerkId, getToken)
    )
      .then((userData) => {
        setUser(userData);
        if (isOwnProfile) setUserDetails(userData);
      })
      .catch((err) => {
        console.error(err);
        if (!known) setUser(null);
      })
      .finally(() => setLoading(false));

    const postsTask = fetchProfilePosts(clerkId, getToken, { viewerId })
      .then(setPosts)
      .catch((err) => console.error(err))
      .finally(() => setPostsLoading(false));

    // Only feeds the followers/following/connections tabs, which are a click away.
    const membersTask = requesterId
      ? fetchMembersBundle(requesterId, getToken)
          .then((bundle) => {
            setMembers(bundle.members);
            setMyFollowing(bundle.following);
            if (meId && !isOwnProfile) {
              setIsFollowing(bundle.following.includes(clerkId));
            }
          })
          .catch((err) => console.error(err))
      : Promise.resolve();

    await Promise.all([userTask, postsTask, membersTask]);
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

  const loadGraphTab = useCallback(
    async (tab: GraphTab) => {
      if (graphUsersRef.current[tab]) return graphInFlight.current[tab];
      if (graphInFlight.current[tab]) return graphInFlight.current[tab];
      setGraphLoading((prev) => ({ ...prev, [tab]: true }));
      const request = (async () => {
        try {
          const token = await getToken();
          const page = await fetchGraph(clerkId, tab, token);
          if (clerkIdRef.current !== clerkId) return;
          setGraphUsers((prev) => ({
            ...prev,
            [tab]: (page.items ?? []).map(graphUserToAppUser),
          }));
        } catch (err) {
          console.error(err);
          if (clerkIdRef.current !== clerkId) return;
          setGraphUsers((prev) => ({ ...prev, [tab]: prev[tab] ?? [] }));
        } finally {
          setGraphLoading((prev) => ({ ...prev, [tab]: false }));
          delete graphInFlight.current[tab];
        }
      })();
      graphInFlight.current[tab] = request;
      return request;
    },
    [clerkId, getToken],
  );

  useEffect(() => {
    setGraphUsers({});
    setGraphLoading({});
    graphInFlight.current = {};
    graphUsersRef.current = {};
  }, [clerkId]);

  useEffect(() => {
    void loadGraphTab("followers");
    void loadGraphTab("following");
    void loadGraphTab("connections");
  }, [loadGraphTab]);

  useEffect(() => {
    if (activeTab === "posts" || activeTab === "saved") return;
    void loadGraphTab(activeTab);
  }, [activeTab, loadGraphTab]);

  useEffect(() => {
    if (activeTab !== "saved" || !isOwnProfile) return;
    let cancelled = false;
    setSavedLoading(true);
    void (async () => {
      try {
        const token = await getToken();
        const data = await api.get<{ posts?: Post[] }>("/api/posts/saved", {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (!cancelled) setSavedPosts(data.data.posts ?? []);
      } catch (err) {
        console.error(err);
        if (!cancelled) setSavedPosts([]);
      } finally {
        if (!cancelled) setSavedLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeTab, getToken, isOwnProfile]);

  const saveCover = async (file: File) => {
    setCoverFile(null);
    try {
      const token = await getToken();
      const url = await uploadMediaFile(file, { token, resourceType: "image" });
      if (!url) throw new Error("Upload failed");
      const res = await api.post<{ user?: AppUser }>(
        "/api/users/create-user",
        {
          clerkId: displayUser.clerkId,
          firstName: displayUser.firstName,
          lastName: displayUser.lastName,
          companyName: displayUser.companyName,
          nickName: displayUser.nickName,
          image: displayUser.image,
          accountType: displayUser.accountType,
          country: displayUser.country,
          county: displayUser.county,
          constituency: displayUser.constituency,
          ward: displayUser.ward,
          coverImage: url,
        },
        { headers: token ? { Authorization: `Bearer ${token}` } : {} },
      );
      if (res.data.user) {
        setUser(res.data.user);
        if (isOwnProfile) setUserDetails(res.data.user);
      }
      toast.success("Cover updated");
    } catch (err) {
      console.error(err);
      const message = axios.isAxiosError(err)
        ? (err.response?.data as { message?: string })?.message
        : null;
      toast.error(message || "Could not update cover");
    }
  };

  useEffect(() => {
    if (!meId || isOwnProfile) return;
    let cancelled = false;
    void (async () => {
      const token = await getToken();
      const rel = await fetchRelationship(clerkId, token).catch(() => null);
      if (cancelled || !rel) return;
      setRelationship(rel);
      setIsFollowing(rel.following);
    })();
    return () => {
      cancelled = true;
    };
  }, [clerkId, meId, isOwnProfile, getToken]);

  const handleFollow = async () => {
    if (!meId || isOwnProfile) return;
    setFollowLoading(true);
    const action = isFollowing ? "unfollow" : "follow";
    try {
      const token = await getToken();
      const res = await fetch(
        `${API_PUBLIC_URL}/api/users/${meId}/follow-action/${clerkId}?action=${action}`,
        {
          method: "POST",
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        },
      );
      const result = await res.json().catch(() => ({}));
      const nowFollowing =
        typeof result.following === "boolean" ? result.following : !isFollowing;
      setIsFollowing(nowFollowing);
      setMyFollowing((prev) =>
        nowFollowing
          ? prev.includes(clerkId)
            ? prev
            : [...prev, clerkId]
          : prev.filter((id) => id !== clerkId),
      );
      const rel = await fetchRelationship(clerkId, token).catch(() => null);
      if (rel) setRelationship(rel);
      void load();
    } catch (err) {
      console.error(err);
    } finally {
      setFollowLoading(false);
    }
  };

  const startProfileCall = async (mode: "audio" | "video") => {
    if (!meId || !chatClient || isOwnProfile) return;
    setCallBusy(true);
    try {
      const channelId = await startDirectChat(chatClient, meId, {
        clerkId,
        firstName: user?.firstName,
        lastName: user?.lastName,
        nickName: user?.nickName,
        companyName: user?.companyName,
        image: user?.image,
      });
      const callId = streamVideoCallId(channelId);
      router.push(
        `/messages/call/${encodeURIComponent(callId)}?caller=true&mode=${mode}`,
      );
    } catch (err) {
      console.error(err);
    } finally {
      setCallBusy(false);
    }
  };

  const startMemberCall = async (member: AppUser, mode: "audio" | "video") => {
    if (!meId || !chatClient || member.clerkId === meId) return;
    setCallBusy(true);
    try {
      const channelId = await startDirectChat(chatClient, meId, {
        clerkId: member.clerkId,
        firstName: member.firstName,
        lastName: member.lastName,
        nickName: member.nickName,
        companyName: member.companyName,
        image: member.image,
      });
      const callId = streamVideoCallId(channelId);
      router.push(
        `/messages/call/${encodeURIComponent(callId)}?caller=true&mode=${mode}`,
      );
    } catch (err) {
      console.error(err);
    } finally {
      setCallBusy(false);
    }
  };

  const requestProfileCall = async (mode: "audio" | "video") => {
    if (!meId || isOwnProfile) return;
    setCallBusy(true);
    try {
      const token = await getToken();
      await createCallRequest(clerkId, mode, token);
    } catch (err) {
      console.error(err);
    } finally {
      setCallBusy(false);
    }
  };

  const handleBlock = async () => {
    if (!meId || isOwnProfile) return;
    setRelBusy(true);
    try {
      const token = await getToken();
      await blockUser(clerkId, token);
      setRelationship((prev) =>
        prev
          ? {
              ...prev,
              blocked: true,
              following: false,
              connected: false,
              canCallDirect: false,
              canRequestCall: false,
              callAvailability: "calls_off",
            }
          : prev,
      );
    } catch (err) {
      console.error(err);
    } finally {
      setRelBusy(false);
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
  const connectionsList = followersList.filter((member) =>
    following.includes(member.clerkId),
  );
  const followersCount =
    relationship?.followersCount ??
    displayUser.followersCount ??
    followers.length;
  const followingCount =
    relationship?.followingCount ??
    displayUser.followingCount ??
    following.length;
  const connectionsCount =
    relationship?.connectionsCount ??
    displayUser.connectionsCount ??
    followers.filter((id) => following.includes(id)).length;
  const tabs: { key: ProfileTab; label: string; count: number }[] = [
    { key: "posts", label: "Posts", count: posts.length },
    ...(isOwnProfile
      ? [{ key: "saved" as const, label: "Saved", count: savedPosts.length }]
      : []),
    { key: "connections", label: "Connections", count: connectionsCount },
    { key: "followers", label: "Followers", count: followersCount },
    { key: "following", label: "Following", count: followingCount },
  ];
  const joinedTabUsers =
    activeTab === "following"
      ? followingList
      : activeTab === "followers"
        ? followersList
        : connectionsList;
  const graphTab = activeTab === "posts" || activeTab === "saved" ? null : activeTab;
  const graphTabUsers = graphTab ? graphUsers[graphTab] : undefined;
  const tabUsers = graphTabUsers ?? joinedTabUsers;
  const graphTabLoading = Boolean(
    graphTab && graphTabUsers === undefined && graphLoading[graphTab] !== false,
  );
  const showGraphLoading =
    Boolean(graphTab) && tabUsers.length === 0 && graphTabLoading;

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
      <div className="relative h-48 bg-linear-to-br from-primary/30 via-violet-900/20 to-background">
        {displayUser.coverImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={displayUser.coverImage} alt="" className="h-full w-full object-cover" />
        ) : null}
        {isOwnProfile ? (
          <>
            <input
              ref={coverInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) setCoverFile(file);
              }}
            />
            <button
              type="button"
              onClick={() => coverInputRef.current?.click()}
              className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full bg-black/60 px-3 py-1.5 text-xs font-semibold text-white"
            >
              <ImagePlus className="h-3.5 w-3.5" />
              Cover
            </button>
          </>
        ) : null}
      </div>
      <MediaEditorDialog
        file={coverFile}
        open={Boolean(coverFile)}
        lockedAspect={2.4}
        onClose={() => setCoverFile(null)}
        onConfirm={(file) => void saveCover(file)}
      />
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
              <div className="flex flex-col items-end gap-2">
                {relationship?.callAvailability ? (
                  <p className="text-xs text-muted-foreground">
                    {callAvailabilityLabel(relationship.callAvailability)}
                  </p>
                ) : null}
                <div className="flex flex-wrap justify-end gap-2">
                  {relationship?.blockedBy ? null : (
                    <>
                  <Button
                    variant={
                      relationship?.connected
                        ? "outline"
                        : isFollowing
                          ? "outline"
                          : "default"
                    }
                    onClick={() => void handleFollow()}
                    disabled={followLoading || relBusy || Boolean(relationship?.blocked)}
                  >
                    {relationship?.connected
                      ? "Connected"
                      : isFollowing
                        ? "Following"
                        : "Follow"}
                  </Button>
                  {relationship?.blocked ? null : relationship?.canCallDirect ? (
                    <>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={callBusy}
                        onClick={() => void startProfileCall("audio")}
                      >
                        <Phone className="h-4 w-4" />
                        Audio
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={callBusy}
                        onClick={() => void startProfileCall("video")}
                      >
                        <Video className="h-4 w-4" />
                        Video
                      </Button>
                    </>
                  ) : relationship?.canRequestCall ? (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={callBusy}
                      onClick={() => void requestProfileCall("video")}
                    >
                      Request Call
                    </Button>
                  ) : null}
                  {relationship?.blocked ? (
                    <span className="px-2 py-1 text-xs font-medium text-muted-foreground">
                      Blocked
                    </span>
                  ) : (
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={relBusy}
                      onClick={() => void handleBlock()}
                    >
                      Block
                    </Button>
                  )}
                    </>
                  )}
                </div>
              </div>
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
              onClick={() => setActiveTab("connections")}
              className="text-left hover:opacity-80"
            >
              <strong>{connectionsCount}</strong>{" "}
              <span className="text-muted-foreground">Connections</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("following")}
              className="text-left hover:opacity-80"
            >
              <strong>{followingCount}</strong>{" "}
              <span className="text-muted-foreground">Following</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("followers")}
              className="text-left hover:opacity-80"
            >
              <strong>{followersCount}</strong>{" "}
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
      {activeTab === "saved" && isOwnProfile ? (
        savedLoading ? (
          <div className="space-y-4 p-4">
            <Skeleton className="h-40 w-full rounded-xl" />
          </div>
        ) : savedPosts.length === 0 ? (
          <p className="py-12 text-center text-muted-foreground">No saved posts yet</p>
        ) : (
          savedPosts.map((post) => (
            <PostCard key={post._id} post={post} allPosts={savedPosts} />
          ))
        )
      ) : activeTab === "posts" ? (
        postsLoading && posts.length === 0 ? (
          <div className="space-y-4 p-4">
            <Skeleton className="h-40 w-full rounded-xl" />
            <Skeleton className="h-40 w-full rounded-xl" />
          </div>
        ) : posts.length === 0 ? (
          <p className="py-12 text-center text-muted-foreground">
            No posts yet
          </p>
        ) : (
          posts.map((post) => (
            <PostCard key={post._id} post={post} allPosts={posts} />
          ))
        )
      ) : showGraphLoading ? (
        <div className="space-y-3 p-4">
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
        </div>
      ) : tabUsers.length === 0 ? (
        <p className="py-12 text-center text-muted-foreground">
          {activeTab === "followers"
            ? "No followers yet"
            : activeTab === "connections"
              ? "No connections yet"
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
                  <ProfileLink
                    userId={id}
                    seed={profileSeedFrom(member)}
                    className="shrink-0"
                  >
                    <PresenceAvatar
                      userId={id}
                      size={48}
                      image={memberImage}
                      fallback={memberName}
                      verified={member.isVerified}
                    />
                  </ProfileLink>
                  <div className="min-w-0 flex-1">
                    <ProfileLink
                      userId={id}
                      seed={profileSeedFrom(member)}
                      className="flex items-center gap-1 font-semibold hover:underline"
                    >
                      <span className="truncate">{memberName}</span>
                      {member.isVerified && <VerifiedBadge size={14} />}
                    </ProfileLink>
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
                    <div className="flex shrink-0 items-center gap-1">
                      {isOwnProfile && activeTab === "connections" ? (
                        <>
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={callBusy}
                            onClick={() => void startMemberCall(member, "audio")}
                            aria-label="Audio call"
                          >
                            <Phone className="h-4 w-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={callBusy}
                            onClick={() => void startMemberCall(member, "video")}
                            aria-label="Video call"
                          >
                            <Video className="h-4 w-4" />
                          </Button>
                        </>
                      ) : null}
                      <Button
                        size="sm"
                        variant={memberFollowing ? "outline" : "default"}
                        disabled={followBusy === id}
                        onClick={() => void toggleMemberFollow(id)}
                        className="rounded-full font-bold"
                      >
                        {memberFollowing ? "Following" : "Follow"}
                      </Button>
                    </div>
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
