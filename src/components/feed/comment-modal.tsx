"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { formatDistanceToNow } from "date-fns";
import { X } from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import { apiGet, apiPost } from "@/lib/api";
import { cn, formatNickHandle } from "@/lib/utils";
import { useUserStore } from "@/stores/userStore";
import { useFeedStore } from "@/stores/feedStore";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import type { Post } from "@/types/post";

type Comment = {
  _id: string;
  text: string;
  createdAt?: string;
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
  const [text, setText] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadComments = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getToken();
      const data = await apiGet<Comment[]>(
        `/api/comments/${post._id}?page=1&limit=50`,
        token,
      );
      setComments(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
      setComments([]);
    } finally {
      setLoading(false);
    }
  }, [getToken, post._id]);

  useEffect(() => {
    if (open) void loadComments();
  }, [open, loadComments]);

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
      await loadComments();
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

          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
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
                    <Avatar className="h-9 w-9 shrink-0">
                      <AvatarImage src={c.user?.image} />
                      <AvatarFallback>
                        {commentAuthorName(c)[0]?.toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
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
                      {c.createdAt && (
                        <time className="mt-1 block text-xs text-muted-foreground">
                          {formatDistanceToNow(new Date(c.createdAt), {
                            addSuffix: true,
                          })}
                        </time>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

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
