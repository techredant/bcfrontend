"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useAuth } from "@/providers/auth-provider";
import { toast } from "sonner";
import { ChevronLeft, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PostCard } from "@/components/feed/post-card";
import { useUiStore } from "@/stores/uiStore";
import { useFeedStore } from "@/stores/feedStore";
import { normalizePost } from "@/lib/normalize-post";
import type { Post } from "@/types/post";
import {
  decideGroupMember,
  getCommunityGroup,
  joinCommunityGroup,
  leaveCommunityGroup,
  listGroupMembers,
  listGroupPosts,
  type CommunityGroup,
  type GroupMember,
} from "@/lib/community-groups";

export default function GroupDetailPage() {
  const params = useParams<{ id: string }>();
  const id = String(params?.id || "");
  const { getToken } = useAuth();
  const openGroupCompose = useUiStore((s) => s.openGroupCompose);
  const deletedPostIds = useFeedStore((s) => s.deletedPostIds);
  const [group, setGroup] = useState<CommunityGroup | null>(null);
  const [locked, setLocked] = useState(false);
  const [posts, setPosts] = useState<Post[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [requests, setRequests] = useState<GroupMember[]>([]);
  const [busy, setBusy] = useState(false);

  const loadGroup = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const token = await getToken();
      const detail = await getCommunityGroup(token, id);
      setGroup(detail.group);
      setLocked(Boolean(detail.locked || detail.group.locked));
      if (detail.locked || detail.group.locked) {
        setPosts([]);
        return;
      }
      const feed = await listGroupPosts(token, id);
      setPosts((feed.posts || []).map((post) => normalizePost(post)));
      setCursor(feed.nextCursor);
      setHasMore(Boolean(feed.hasMore));
      const people = await listGroupMembers(token, id, "active");
      setMembers(people.members || []);
      const role = detail.group.membership?.role;
      if (role === "owner" || role === "admin") {
        const pending = await listGroupMembers(token, id, "pending");
        setRequests(pending.members || []);
      } else {
        setRequests([]);
      }
    } catch (err) {
      console.error(err);
      setGroup(null);
    } finally {
      setLoading(false);
    }
  }, [getToken, id]);

  useEffect(() => {
    void loadGroup();
  }, [loadGroup]);

  useEffect(() => {
    const onPost = (event: Event) => {
      const post = (event as CustomEvent<Post>).detail;
      if (!post?.groupId || String(post.groupId) !== id) return;
      setPosts((current) => {
        if (current.some((item) => item._id === post._id)) return current;
        return [normalizePost(post), ...current];
      });
    };
    window.addEventListener("broadcast-group-post", onPost);
    return () => window.removeEventListener("broadcast-group-post", onPost);
  }, [id]);

  const visiblePosts = posts.filter((post) => !deletedPostIds[post._id]);
  const membership = group?.membership;
  const isMember = membership?.status === "active";
  const isManager = membership?.role === "owner" || membership?.role === "admin";

  const onJoin = async () => {
    setBusy(true);
    try {
      const token = await getToken();
      const result = await joinCommunityGroup(token, id);
      toast.success(result.pending ? "Request sent" : "You joined the group");
      await loadGroup();
    } catch (err) {
      console.error(err);
      toast.error("Couldn't join this group");
    } finally {
      setBusy(false);
    }
  };

  const onLeave = async () => {
    setBusy(true);
    try {
      const token = await getToken();
      await leaveCommunityGroup(token, id);
      toast.success("You left the group");
      await loadGroup();
    } catch (err) {
      console.error(err);
      toast.error("Couldn't leave this group");
    } finally {
      setBusy(false);
    }
  };

  const onDecision = async (
    userId: string,
    action: "approve" | "decline" | "remove",
  ) => {
    try {
      const token = await getToken();
      await decideGroupMember(token, id, userId, action);
      await loadGroup();
    } catch (err) {
      console.error(err);
      toast.error("Couldn't update that member");
    }
  };

  const loadMore = async () => {
    if (!cursor) return;
    try {
      const token = await getToken();
      const feed = await listGroupPosts(token, id, cursor);
      setPosts((current) => {
        const seen = new Set(current.map((post) => post._id));
        const next = (feed.posts || [])
          .map((post) => normalizePost(post))
          .filter((post) => !seen.has(post._id));
        return [...current, ...next];
      });
      setCursor(feed.nextCursor);
      setHasMore(Boolean(feed.hasMore));
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="min-h-screen pb-16">
      <header className="sticky top-0 z-20 border-b border-border/40 bg-background/90 backdrop-blur-md">
        <div className="flex items-center gap-2 px-3 py-3">
          <Link href="/groups" className="rounded-full p-1 hover:bg-muted" aria-label="Back to groups">
            <ChevronLeft className="h-5 w-5" />
          </Link>
          <h1 className="truncate text-lg font-bold">{group?.name || "Group"}</h1>
        </div>
      </header>

      {loading && !group ? (
        <p className="px-4 py-8 text-sm text-muted-foreground">Loading group…</p>
      ) : !group ? (
        <p className="px-4 py-8 text-sm text-muted-foreground">This group isn't available.</p>
      ) : (
        <>
          <section className="space-y-3 border-b border-border/50 px-4 py-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {group.privacy === "private" ? <Lock className="h-3.5 w-3.5" /> : null}
                  {group.privacy === "private" ? "Private group" : "Public group"}
                </p>
                {group.description ? (
                  <p className="mt-2 text-sm leading-relaxed">{group.description}</p>
                ) : null}
                <p className="mt-2 text-xs text-muted-foreground">
                  {group.memberCount} {group.memberCount === 1 ? "member" : "members"}
                  {locked ? "" : ` · ${group.postCount} posts`}
                </p>
              </div>
              {isMember ? (
                membership?.role === "owner" ? null : (
                  <Button variant="outline" size="sm" disabled={busy} onClick={() => void onLeave()}>
                    Leave
                  </Button>
                )
              ) : membership?.status === "pending" ? (
                <Button size="sm" disabled>
                  Requested
                </Button>
              ) : group.joinPolicy === "invite" ? (
                <Button size="sm" disabled>
                  Invite only
                </Button>
              ) : (
                <Button size="sm" disabled={busy} onClick={() => void onJoin()}>
                  {group.joinPolicy === "request" ? "Request to join" : "Join"}
                </Button>
              )}
            </div>
            {isMember && group.canPost ? (
              <button
                type="button"
                onClick={() =>
                  openGroupCompose({
                    id: group._id,
                    name: group.name,
                    privacy: group.privacy,
                  })
                }
                className="w-full rounded-full bg-muted/80 px-4 py-2 text-left text-[15px] text-muted-foreground"
              >
                Post to {group.name}
              </button>
            ) : null}
          </section>

          {locked ? (
            <p className="px-4 py-10 text-center text-sm text-muted-foreground">
              Posts in this private group are visible to members only.
            </p>
          ) : (
            <div>
              {visiblePosts.length === 0 ? (
                <p className="px-4 py-10 text-center text-sm text-muted-foreground">
                  No posts in this group yet.
                </p>
              ) : (
                visiblePosts.map((post) => (
                  <PostCard key={post._id} post={post} allPosts={visiblePosts} />
                ))
              )}
              {hasMore ? (
                <div className="px-4 py-4">
                  <Button variant="outline" onClick={() => void loadMore()}>
                    More posts
                  </Button>
                </div>
              ) : null}
            </div>
          )}

          {!locked && members.length > 0 ? (
            <section className="border-t border-border/50 px-4 py-4">
              <h2 className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                Members
              </h2>
              <ul className="space-y-2">
                {members.map((member) => (
                  <li key={member.userId} className="flex items-center justify-between gap-2 text-sm">
                    <span className="truncate font-semibold">
                      {memberName(member)}
                      <span className="ml-2 text-xs font-medium text-muted-foreground">
                        {member.role}
                      </span>
                    </span>
                    {isManager && member.role !== "owner" ? (
                      <button
                        type="button"
                        className="text-xs font-semibold text-muted-foreground"
                        onClick={() => void onDecision(member.userId, "remove")}
                      >
                        Remove
                      </button>
                    ) : null}
                  </li>
                ))}
              </ul>
              {requests.length > 0 ? (
                <div className="mt-4">
                  <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                    Requests
                  </h3>
                  <ul className="space-y-2">
                    {requests.map((member) => (
                      <li key={member.userId} className="flex items-center justify-between gap-2 text-sm">
                        <span className="truncate">{memberName(member)}</span>
                        <span className="flex gap-2">
                          <button
                            type="button"
                            className="text-xs font-bold text-primary"
                            onClick={() => void onDecision(member.userId, "approve")}
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            className="text-xs font-semibold text-muted-foreground"
                            onClick={() => void onDecision(member.userId, "decline")}
                          >
                            Decline
                          </button>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}

function memberName(member: GroupMember) {
  const user = member.user;
  const full = `${user?.firstName || ""} ${user?.lastName || ""}`.trim();
  return full || user?.companyName || user?.nickName || "Member";
}
