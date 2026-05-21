"use client";

import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import {
  Heart,
  MessageCircle,
  Repeat2,
  Eye,
  Quote,
} from "lucide-react";
import { useAuth } from "@clerk/nextjs";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { apiPost } from "@/lib/api";
import { cn, formatNickHandle, stripNickPrefix } from "@/lib/utils";
import { getPoliticalColors } from "@/constants/political-theme";
import { useUserStore } from "@/stores/userStore";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { VerifiedBadge } from "@/components/shared/VerifiedBadge";
import { getPostBody } from "@/components/feed/post-body";
import { LikeBubbles } from "@/components/feed/like-bubbles";
import { CommentModal } from "@/components/feed/comment-modal";
import { PostOptionsMenu } from "@/components/feed/post-options-menu";
import type { Post } from "@/types/post";
import { useFeedStore } from "@/stores/feedStore";
import { motion } from "framer-motion";

type PostCardProps = {
  post: Post;
  variant?: "default" | "home";
};

function authorName(post: Post) {
  const u = post.user;
  if (!u) return "Member";
  const full = `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim();
  return full || u.companyName || u.nickName || "Member";
}

function ActionItem({
  children,
  onClick,
  disabled,
  active,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "flex min-w-[52px] flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1 transition-colors disabled:opacity-50",
        active && "text-[#E0245E]",
      )}
    >
      {children}
    </button>
  );
}

function ActionCount({
  count,
  className,
}: {
  count?: number;
  className?: string;
}) {
  if (!count || count <= 0) return null;
  return (
    <span
      className={cn(
        "text-[10px] font-extrabold tabular-nums leading-none",
        className,
      )}
    >
      {count}
    </span>
  );
}

export function PostCard({ post, variant = "default" }: PostCardProps) {
  const { resolvedTheme } = useTheme();
  const { getToken, userId } = useAuth();
  const userDetails = useUserStore((s) => s.userDetails);
  const clerkId = userDetails?.clerkId ?? userId;
  const updatePost = useFeedStore((s) => s.updatePost);
  const [likeBurst, setLikeBurst] = useState(0);
  const [localLikes, setLocalLikes] = useState<string[]>(post.likes ?? []);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const isHome = variant === "home";
  const body = getPostBody(post);
  const civic = getPoliticalColors(resolvedTheme === "dark");
  const isOwner = Boolean(clerkId && post.user?.clerkId === clerkId);

  useEffect(() => {
    setLocalLikes(post.likes ?? []);
  }, [post._id, post.likes]);

  const liked = clerkId ? localLikes.includes(clerkId) : false;
  const likeCount = localLikes.length;
  const recastCount =
    typeof post.recastCount === "number"
      ? post.recastCount
      : Array.isArray(post.recasts)
        ? post.recasts.length
        : 0;
  const quoteCount =
    typeof post.quoteCount === "number"
      ? post.quoteCount
      : Array.isArray(post.recites)
        ? post.recites.length
        : 0;

  const handleLike = async () => {
    if (!clerkId) return;

    const wasLiked = liked;
    const optimisticLikes = wasLiked
      ? localLikes.filter((id) => id !== clerkId)
      : [...localLikes, clerkId];

    setLocalLikes(optimisticLikes);
    updatePost({ ...post, likes: optimisticLikes });

    if (!wasLiked) {
      setLikeBurst((n) => n + 1);
    }

    try {
      const token = await getToken();
      const updated = await apiPost<Post>(
        `/api/posts/${post._id}/like`,
        { userId: clerkId },
        token,
      );
      setLocalLikes(updated.likes ?? optimisticLikes);
      updatePost(updated);
    } catch (err) {
      console.error(err);
      setLocalLikes(post.likes ?? []);
      updatePost(post);
    }
  };

  const handleRecast = async () => {
    if (!clerkId) return;
    try {
      const token = await getToken();
      const nickname =
        stripNickPrefix(userDetails?.nickName) ||
        userDetails?.firstName ||
        "Member";
      const updated = await apiPost<Post>(
        `/api/posts/${post._id}/recast`,
        { userId: clerkId, nickname },
        token,
      );
      updatePost(updated);
    } catch (err) {
      console.error(err);
    }
  };

  const profileId = post.user?.clerkId;

  return (
    <>
      <motion.article
        layout
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18 }}
        className={cn(
          "px-3 py-4 transition-colors",
          isHome
            ? "mx-1 rounded-2xl border border-transparent hover:border-border/60 hover:bg-muted/30"
            : "border-b border-border hover:bg-accent/20",
        )}
        style={
          isHome
            ? {
                backgroundColor: civic.cardBg,
                borderColor: civic.cardBorder,
              }
            : undefined
        }
      >
        <div className="flex gap-3">
          <Link
            href={profileId ? `/profile/${profileId}` : "#"}
            className="shrink-0"
          >
            <Avatar className={cn(isHome ? "h-11 w-11" : "h-10 w-10")}>
              <AvatarImage src={post.user?.image} />
              <AvatarFallback>{authorName(post)[0]}</AvatarFallback>
            </Avatar>
          </Link>

          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 flex-wrap items-baseline gap-x-1 gap-y-0">
                <Link
                  href={profileId ? `/profile/${profileId}` : "#"}
                  className="truncate font-bold hover:opacity-80"
                >
                  {authorName(post)}
                </Link>
                {post.user?.isVerified && <VerifiedBadge size={15} />}
                {post.user?.nickName && (
                  <span className="truncate text-[15px] text-muted-foreground">
                    {formatNickHandle(post.user.nickName)}
                  </span>
                )}
                <span className="text-muted-foreground/60">·</span>
                <time className="shrink-0 text-[15px] text-muted-foreground">
                  {post.createdAt
                    ? formatDistanceToNow(new Date(post.createdAt), {
                        addSuffix: false,
                      })
                    : ""}
                </time>
              </div>
              <PostOptionsMenu post={post} isOwner={isOwner} />
            </div>

            {body && (
              <p className="mt-1.5 whitespace-pre-wrap text-[15px] leading-[1.45]">
                {body}
              </p>
            )}

            {post.media && post.media.length > 0 && (
              <div
                className={cn(
                  "mt-3 overflow-hidden rounded-2xl bg-muted/30",
                  post.media.length > 1 && "grid grid-cols-2 gap-1",
                )}
              >
                {post.media.slice(0, 4).map((url, i) => (
                  <img
                    key={`${url}-${i}`}
                    src={url}
                    alt=""
                    className="max-h-[420px] w-full object-cover"
                  />
                ))}
              </div>
            )}

            {/* Civic engagement bar — matches mobile */}
            <div
              className="relative z-20 mt-3 flex items-end justify-between overflow-visible rounded-xl border px-1 py-2"
              style={{
                backgroundColor: civic.actionBar,
                borderColor: civic.cardBorder,
              }}
            >
              <ActionItem onClick={() => setCommentsOpen(true)}>
                <div className="flex flex-row items-center gap-1 text-muted-foreground">
                  <MessageCircle className="h-[17px] w-[17px]" strokeWidth={2} />
                  <ActionCount count={post.commentCount} />
                </div>
              </ActionItem>

              <ActionItem
                onClick={() =>
                  toast.message("Recite — use mobile app for full quote flow")
                }
              >
                <div className="flex flex-row items-center gap-1 text-muted-foreground">
                  <Quote className="h-[17px] w-[17px]" strokeWidth={2} />
                  <ActionCount count={quoteCount} />
                </div>
              </ActionItem>

              <ActionItem onClick={() => void handleRecast()}>
                <div
                  className="flex flex-row items-center gap-1"
                  style={{ color: "var(--muted-foreground)" }}
                >
                  <Repeat2 className="h-[17px] w-[17px]" strokeWidth={2} />
                  <ActionCount count={recastCount} />
                </div>
              </ActionItem>

              <div className="relative z-30">
                <ActionItem onClick={() => void handleLike()} active={liked}>
                  <div className="relative flex flex-row items-center gap-1">
                    <LikeBubbles burstKey={likeBurst} />
                    <motion.span
                      key={liked ? "liked" : "unliked"}
                      initial={{ scale: 1 }}
                      animate={{ scale: liked ? [1, 1.35, 1] : 1 }}
                      transition={{ duration: 0.35, ease: "easeOut" }}
                      className="relative z-10 flex flex-row items-center gap-1"
                    >
                      <Heart
                        className={cn(
                          "h-[17px] w-[17px]",
                          liked && "fill-[#E0245E] text-[#E0245E]",
                        )}
                        strokeWidth={2}
                      />
                      <ActionCount
                        count={likeCount}
                        className={liked ? "text-[#E0245E]" : undefined}
                      />
                    </motion.span>
                  </div>
                </ActionItem>
              </div>

              <ActionItem disabled>
                <div className="flex flex-row items-center gap-1 text-muted-foreground">
                  <Eye className="h-[17px] w-[17px]" strokeWidth={2} />
                  <ActionCount count={post.views} />
                </div>
              </ActionItem>
            </div>
          </div>
        </div>
      </motion.article>

      <CommentModal
        post={post}
        open={commentsOpen}
        onOpenChange={setCommentsOpen}
      />
    </>
  );
}
