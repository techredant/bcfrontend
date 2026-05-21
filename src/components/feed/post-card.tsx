"use client";

import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import {
  Heart,
  MessageCircle,
  Repeat2,
  BarChart2,
  Share2,
  MoreHorizontal,
} from "lucide-react";
import { useAuth } from "@clerk/nextjs";
import { useEffect, useState } from "react";
import { apiPost } from "@/lib/api";
import { cn, formatNickHandle, stripNickPrefix } from "@/lib/utils";
import { useUserStore } from "@/stores/userStore";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { VerifiedBadge } from "@/components/shared/VerifiedBadge";
import { getPostBody } from "@/components/feed/post-body";
import { LikeBubbles } from "@/components/feed/like-bubbles";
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

function ActionBtn({
  children,
  className,
  onClick,
  disabled,
}: {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "group flex items-center gap-1.5 rounded-full px-2 py-1.5 text-sm transition-colors",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function PostCard({ post, variant = "default" }: PostCardProps) {
  const { getToken, userId } = useAuth();
  const userDetails = useUserStore((s) => s.userDetails);
  const clerkId = userDetails?.clerkId ?? userId;
  const updatePost = useFeedStore((s) => s.updatePost);
  const [likeBurst, setLikeBurst] = useState(0);
  const [localLikes, setLocalLikes] = useState<string[]>(post.likes ?? []);
  const isHome = variant === "home";
  const body = getPostBody(post);

  useEffect(() => {
    setLocalLikes(post.likes ?? []);
  }, [post._id, post.likes]);

  const liked = clerkId ? localLikes.includes(clerkId) : false;
  const likeCount = localLikes.length;
  const recastCount = Array.isArray(post.recasts) ? post.recasts.length : 0;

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
    <motion.article
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
      className={cn(
        "px-3 py-4 transition-colors",
        isHome
          ? "mx-1 rounded-2xl hover:bg-muted/40"
          : "border-b border-border hover:bg-accent/30",
      )}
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
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 shrink-0 rounded-full opacity-60 hover:opacity-100"
            >
              <MoreHorizontal className="h-4 w-4" />
            </Button>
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

          <div
            className={cn(
              "mt-3 flex items-center justify-between text-muted-foreground",
              isHome ? "max-w-[420px]" : "max-w-md",
            )}
          >
            <ActionBtn className="hover:bg-sky-500/10 hover:text-sky-500">
              <MessageCircle className="h-[18px] w-[18px]" />
              {(post.commentCount ?? 0) > 0 && (
                <span className="text-xs tabular-nums">
                  {post.commentCount}
                </span>
              )}
            </ActionBtn>
            <ActionBtn
              onClick={handleRecast}
              className="hover:bg-emerald-500/10 hover:text-emerald-500"
            >
              <Repeat2 className="h-[18px] w-[18px]" />
              {recastCount > 0 && (
                <span className="text-xs tabular-nums">{recastCount}</span>
              )}
            </ActionBtn>
            <ActionBtn
              onClick={handleLike}
              className={cn(
                "relative",
                liked
                  ? "text-rose-500"
                  : "hover:bg-rose-500/10 hover:text-rose-500",
              )}
            >
              <LikeBubbles burstKey={likeBurst} />
              <motion.span
                key={liked ? "liked" : "unliked"}
                initial={{ scale: 1 }}
                animate={{ scale: liked ? [1, 1.35, 1] : 1 }}
                transition={{ duration: 0.35, ease: "easeOut" }}
                className="relative z-10 flex items-center gap-1.5"
              >
                <Heart
                  className={cn("h-[18px] w-[18px]", liked && "fill-current")}
                />
                {likeCount > 0 && (
                  <span className="text-xs tabular-nums">{likeCount}</span>
                )}
              </motion.span>
            </ActionBtn>
            <ActionBtn className="hover:bg-primary/10 hover:text-primary">
              <BarChart2 className="h-[18px] w-[18px]" />
              {(post.views ?? 0) > 0 && (
                <span className="text-xs tabular-nums">{post.views}</span>
              )}
            </ActionBtn>
            <ActionBtn className="hover:bg-muted hover:text-foreground">
              <Share2 className="h-[18px] w-[18px]" />
            </ActionBtn>
          </div>
        </div>
      </div>
    </motion.article>
  );
}
