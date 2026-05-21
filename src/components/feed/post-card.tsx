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
import { useState } from "react";
import { apiPost } from "@/lib/api";
import { cn, formatNickHandle, stripNickPrefix } from "@/lib/utils";
import { useUserStore } from "@/stores/userStore";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { VerifiedBadge } from "@/components/shared/VerifiedBadge";
import type { Post } from "@/types/post";
import { useFeedStore } from "@/stores/feedStore";
import { motion } from "framer-motion";

type PostCardProps = {
  post: Post;
};

function authorName(post: Post) {
  const u = post.user;
  if (!u) return "Member";
  const full = `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim();
  return full || u.companyName || u.nickName || "Member";
}

export function PostCard({ post }: PostCardProps) {
  const { getToken, userId } = useAuth();
  const userDetails = useUserStore((s) => s.userDetails);
  const clerkId = userDetails?.clerkId ?? userId;
  const updatePost = useFeedStore((s) => s.updatePost);
  const [liking, setLiking] = useState(false);

  const liked = clerkId
    ? (post.likes?.includes(clerkId) ?? false)
    : false;
  const likeCount = post.likes?.length ?? 0;
  const recastCount = post.recasts?.length ?? 0;

  const handleLike = async () => {
    if (!clerkId || liking) return;
    setLiking(true);
    try {
      const token = await getToken();
      const updated = await apiPost<Post>(
        `/api/posts/${post._id}/like`,
        { userId: clerkId },
        token,
      );
      updatePost(updated);
    } catch (err) {
      console.error(err);
    } finally {
      setLiking(false);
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
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="border-b border-border px-4 py-3 transition-colors hover:bg-accent/30"
    >
      <div className="flex gap-3">
        <Link href={profileId ? `/profile/${profileId}` : "#"}>
          <Avatar className="h-10 w-10">
            <AvatarImage src={post.user?.image} />
            <AvatarFallback>{authorName(post)[0]}</AvatarFallback>
          </Avatar>
        </Link>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 flex-wrap items-center gap-1">
              <Link
                href={profileId ? `/profile/${profileId}` : "#"}
                className="truncate font-bold hover:underline"
              >
                {authorName(post)}
              </Link>
              {post.user?.isVerified && <VerifiedBadge size={16} />}
              {post.user?.nickName && (
                <span className="truncate text-muted-foreground">
                  {formatNickHandle(post.user.nickName)}
                </span>
              )}
              <span className="text-muted-foreground">·</span>
              <time className="text-muted-foreground">
                {post.createdAt
                  ? formatDistanceToNow(new Date(post.createdAt), {
                      addSuffix: true,
                    })
                  : ""}
              </time>
            </div>
            <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </div>

          {post.text && (
            <p className="mt-1 whitespace-pre-wrap text-[15px] leading-relaxed">
              {post.text}
            </p>
          )}

          {post.media && post.media.length > 0 && (
            <div
              className={cn(
                "mt-3 overflow-hidden rounded-2xl border border-border",
                post.media.length > 1 && "grid grid-cols-2 gap-0.5",
              )}
            >
              {post.media.slice(0, 4).map((url, i) => (
                <img
                  key={`${url}-${i}`}
                  src={url}
                  alt=""
                  className="max-h-[400px] w-full object-cover"
                />
              ))}
            </div>
          )}

          <div className="mt-2 flex max-w-md justify-between text-muted-foreground">
            <Button
              variant="ghost"
              size="sm"
              className="gap-1.5 text-muted-foreground hover:text-sky-500"
            >
              <MessageCircle className="h-4 w-4" />
              <span className="text-xs">{post.commentCount ?? 0}</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleRecast}
              className="gap-1.5 text-muted-foreground hover:text-green-500"
            >
              <Repeat2 className="h-4 w-4" />
              <span className="text-xs">{recastCount}</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleLike}
              disabled={liking}
              className={cn(
                "gap-1.5",
                liked
                  ? "text-pink-500"
                  : "text-muted-foreground hover:text-pink-500",
              )}
            >
              <Heart className={cn("h-4 w-4", liked && "fill-current")} />
              <span className="text-xs">{likeCount}</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="gap-1.5 text-muted-foreground"
            >
              <BarChart2 className="h-4 w-4" />
              <span className="text-xs">{post.views ?? 0}</span>
            </Button>
            <Button variant="ghost" size="icon" className="h-8 w-8">
              <Share2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
    </motion.article>
  );
}
