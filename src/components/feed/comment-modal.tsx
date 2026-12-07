"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/providers/auth-provider";
import { formatDistanceToNow } from "date-fns";
import { Heart, X } from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import { apiGet, apiPost } from "@/lib/api";
import { cn, formatNickHandle } from "@/lib/utils";
import { useUserStore } from "@/stores/userStore";
import { useFeedStore } from "@/stores/feedStore";
import { PresenceAvatar } from "@/components/presence/presence-avatar";
import { Button } from "@/components/ui/button";
import { MentionPicker, type MentionListTab } from "@/components/feed/mention-picker";
import { useChatContacts } from "@/hooks/useChatContacts";
import { applyMentionSelection, extractMentionQuery, insertMention } from "@/lib/mention-utils";
import type { Post } from "@/types/post";
import type { AppUser } from "@/types/user";

const PAGE_SIZE = 5;

type CommentReply = {
  _id: string;
  text: string;
  userId?: string;
  createdAt?: string;
  likes?: string[];
  user?: {
    clerkId?: string;
    firstName?: string;
    lastName?: string;
    nickName?: string;
    image?: string;
  };
};

type Comment = {
  _id: string;
  text: string;
  createdAt?: string;
  likes?: string[];
  replies?: CommentReply[];
  user?: {
    clerkId?: string;
    firstName?: string;
    lastName?: string;
    nickName?: string;
    image?: string;
  };
};

type CommentModalProps = {
  post: Post;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

function commentAuthorName(c: Comment) {
  const u = c.user;
  if (!u) return "Member";
  const full = `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim();
  return full || u.nickName || "Member";
}

export function CommentModal({ post, open, onOpenChange }: CommentModalProps) {
  const { getToken, userId } = useAuth();
  const clerkId = useUserStore((s) => s.userDetails?.clerkId) ?? userId;
  const updatePost = useFeedStore((s) => s.updatePost);
  const [comments, setComments] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [text, setText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const { following, followers, loading: contactsLoading } = useChatContacts();
  const userDetails = useUserStore((s) => s.userDetails);
  const mentionQuery = extractMentionQuery(replyTo ? replyText : text);
  const [mentionTab, setMentionTab] = useState<MentionListTab>("following");
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  const loadComments = useCallback(
    async (pageNum: number, replace: boolean) => {
      if (replace) setLoading(true);
      else setLoadingMore(true);
      try {
        const token = await getToken();
        const data = await apiGet<Comment[]>(
          `/api/comments/${post._id}?page=${pageNum}&limit=${PAGE_SIZE}${
            clerkId ? `&viewerId=${encodeURIComponent(clerkId)}` : ""
          }`,
          token,
        );
        const list = Array.isArray(data) ? data : [];
        setComments((prev) => (replace ? list : [...prev, ...list]));
        setHasMore(list.length >= PAGE_SIZE);
        setPage(pageNum);
      } catch (err) {
        console.error(err);
        if (replace) setComments([]);
        setHasMore(false);
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [getToken, post._id, clerkId],
  );

  useEffect(() => {
    if (!open) return;
    setComments([]);
    setPage(1);
    setHasMore(false);
    void loadComments(1, true);
  }, [open, loadComments]);

  useEffect(() => {
    if (!open || !hasMore || loading || loadingMore) return;
    const node = sentinelRef.current;
    const root = listRef.current;
    if (!node || !root) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          void loadComments(page + 1, false);
        }
      },
      { root, rootMargin: "80px", threshold: 0 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [open, hasMore, loading, loadingMore, page, loadComments, comments.length]);

  const likeComment = async (comment: Comment) => {
    if (!clerkId) return;
    try {
      const token = await getToken();
      const updated = await apiPost<Comment>(`/api/comments/${comment._id}/like`, {}, token);
      setComments((prev) => prev.map((item) => (item._id === comment._id ? { ...item, ...updated } : item)));
    } catch (err) {
      console.error(err);
    }
  };

  const submitReply = async (commentId: string) => {
    if (!clerkId || !replyText.trim()) return;
    setSubmitting(true);
    try {
      const token = await getToken();
      const updated = await apiPost<Comment>(
        `/api/comments/${commentId}/replies`,
        { text: replyText.trim(), userName: userDetails?.nickName || userDetails?.firstName },
        token,
      );
      setComments((prev) => prev.map((item) => (item._id === commentId ? { ...item, ...updated } : item)));
      setReplyText("");
      setReplyTo(null);
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  const pickMention = (member: AppUser) => {
    const apply = (prev: string) =>
      applyMentionSelection(prev, member.nickName ?? "") ?? insertMention(prev, member.nickName ?? "");
    if (replyTo) setReplyText(apply);
    else setText(apply);
  };

  const handleSubmit = async () => {
    if (!clerkId || !text.trim()) return;
    setSubmitting(true);
    try {
      const token = await getToken();
      await apiPost(
        `/api/comments/${post._id}/comments`,
        { userId: clerkId, text: text.trim() },
        token,
      );
      setText("");
      await loadComments(1, true);
      updatePost({
        ...post,
        commentCount: (post.commentCount ?? 0) + 1,
      });
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 flex max-h-[85vh] w-full max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col rounded-2xl border border-border bg-card shadow-xl outline-none">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <Dialog.Title className="text-lg font-bold">Comments</Dialog.Title>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" className="rounded-full">
                <X className="h-5 w-5" />
              </Button>
            </Dialog.Close>
          </div>

          <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
            {loading ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Loading…
              </p>
            ) : comments.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No comments yet. Start the conversation.
              </p>
            ) : (
              <ul className="space-y-4">
                {comments.map((c) => (
                  <li key={c._id} className="flex gap-3">
                    <PresenceAvatar
                      userId={c.user?.clerkId}
                      size={36}
                      image={c.user?.image}
                      fallback={commentAuthorName(c)}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold">
                        {commentAuthorName(c)}
                        {c.user?.nickName && (
                          <span className="ml-1 font-normal text-muted-foreground">
                            {formatNickHandle(c.user.nickName)}
                          </span>
                        )}
                      </p>
                      <p className="mt-0.5 whitespace-pre-wrap text-sm">
                        {c.text}
                      </p>
                      <div className="mt-1 flex items-center gap-3 text-xs text-muted-foreground">
                        {c.createdAt && (
                          <time>
                            {formatDistanceToNow(new Date(c.createdAt), {
                              addSuffix: true,
                            })}
                          </time>
                        )}
                        <button type="button" onClick={() => void likeComment(c)} className="inline-flex items-center gap-1">
                          <Heart
                            className={cn(
                              "h-3.5 w-3.5",
                              clerkId && c.likes?.includes(clerkId) && "fill-red-500 text-red-500",
                            )}
                          />
                          {c.likes?.length ?? 0}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setReplyTo(c._id);
                            setReplyText("");
                          }}
                        >
                          Reply
                        </button>
                      </div>
                      {c.replies && c.replies.length > 0 ? (
                        <ul className="mt-2 space-y-2 border-l border-border pl-3">
                          {c.replies.map((reply) => (
                            <li key={reply._id}>
                              <p className="text-sm font-semibold">
                                {reply.user
                                  ? `${reply.user.firstName ?? ""} ${reply.user.lastName ?? ""}`.trim() ||
                                    reply.user.nickName ||
                                    "Member"
                                  : "Member"}
                              </p>
                              <p className="text-sm">{reply.text}</p>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                      {replyTo === c._id ? (
                        <div className="mt-2 flex gap-2">
                          <textarea
                            value={replyText}
                            onChange={(event) => setReplyText(event.target.value)}
                            rows={2}
                            placeholder="Write a reply…"
                            className="min-h-[40px] flex-1 resize-none rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none"
                          />
                          <Button size="sm" disabled={submitting || !replyText.trim()} onClick={() => void submitReply(c._id)}>
                            Reply
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  </li>
                ))}
                {hasMore ? (
                  <li>
                    <div ref={sentinelRef} className="h-4" />
                    {loadingMore ? (
                      <p className="py-2 text-center text-xs text-muted-foreground">
                        Loading more…
                      </p>
                    ) : null}
                  </li>
                ) : null}
              </ul>
            )}
          </div>

          {mentionQuery !== null ? (
            <div className="border-t border-border px-4 pt-3">
              <MentionPicker
                followers={followers}
                following={following}
                followersCount={userDetails?.followersCount}
                followingCount={userDetails?.followingCount}
                selectedTab={mentionTab}
                onTabChange={setMentionTab}
                query={mentionQuery}
                loading={contactsLoading}
                onSelect={pickMention}
              />
            </div>
          ) : null}
          <div className="border-t border-border p-4">
            <div className="flex gap-2">
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Write a comment…"
                rows={2}
                className={cn(
                  "min-h-[44px] flex-1 resize-none rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring",
                )}
              />
              <Button
                disabled={submitting || !text.trim()}
                onClick={() => void handleSubmit()}
              >
                Post
              </Button>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
