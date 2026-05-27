"use client";

import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import {
  Heart,
  MessageCircle,
  Repeat2,
  Eye,
  Quote,
  MapPin,
} from "lucide-react";
import { useAuth } from "@clerk/nextjs";
import { useTheme } from "next-themes";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { apiPost } from "@/lib/api";
import { cn, formatNickHandle, stripNickPrefix } from "@/lib/utils";
import { formatPostLevel, getPoliticalColors } from "@/constants/political-theme";
import { useUserStore } from "@/stores/userStore";
import {
  PresenceAvatar,
  PresenceLiveLabel,
} from "@/components/presence/presence-avatar";
import { VerifiedBadge } from "@/components/shared/VerifiedBadge";
import { getPostBody } from "@/components/feed/post-body";
import { LikeBubbles } from "@/components/feed/like-bubbles";
import { CommentModal } from "@/components/feed/comment-modal";
import { MediaViewerModal } from "@/components/feed/media-viewer-modal";
import { PostMediaTile } from "@/components/feed/post-media-tile";
import { PostOptionsMenu } from "@/components/feed/post-options-menu";
import { resolveMediaUrl } from "@/lib/media-utils";
import type { Post } from "@/types/post";
import { useFeedStore } from "@/stores/feedStore";
import { motion } from "framer-motion";

type PostCardProps = {
  post: Post;
  variant?: "default" | "home";
  allPosts?: Post[];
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
        "flex shrink-0 items-center justify-center rounded-full px-2 py-1.5 transition-colors hover:bg-muted/40 disabled:opacity-50",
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
        "text-xs font-extrabold tabular-nums leading-none",
        className,
      )}
    >
      {count}
    </span>
  );
}

function CollapsiblePostBody({
  body,
  accentColor,
}: {
  body: string;
  accentColor: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const textRef = useRef<HTMLParagraphElement>(null);
  const [showToggle, setShowToggle] = useState(false);

  const measureClamp = useCallback(() => {
    const el = textRef.current;
    if (!el) return;
    if (expanded) {
      setShowToggle(true);
      return;
    }
    setShowToggle(el.scrollHeight > el.clientHeight + 1);
  }, [expanded]);

  useEffect(() => {
    setExpanded(false);
  }, [body]);

  useEffect(() => {
    measureClamp();
  }, [body, expanded, measureClamp]);

  useEffect(() => {
    const el = textRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => measureClamp());
    observer.observe(el);
    return () => observer.disconnect();
  }, [measureClamp]);

  return (
    <div className="mt-2 px-4">
      <p
        ref={textRef}
        className={cn(
          "whitespace-pre-wrap text-[15px] leading-[1.45]",
          !expanded && "line-clamp-4",
        )}
      >
        {body}
      </p>
      {showToggle ? (
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="mt-1 text-sm font-semibold hover:opacity-80"
          style={{ color: accentColor }}
        >
          {expanded ? "Show less" : "Show more"}
        </button>
      ) : null}
    </div>
  );
}

export function PostCard({ post, variant = "default", allPosts }: PostCardProps) {
  const { resolvedTheme } = useTheme();
  const { getToken, userId } = useAuth();
  const userDetails = useUserStore((s) => s.userDetails);
  const clerkId = userDetails?.clerkId ?? userId;
  const updatePost = useFeedStore((s) => s.updatePost);
  const [likeBurst, setLikeBurst] = useState(0);
  const [localLikes, setLocalLikes] = useState<string[]>(post.likes ?? []);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentPost, setCommentPost] = useState<Post>(post);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [mediaIndex, setMediaIndex] = useState(0);
  const isHome = variant === "home";
  const body = getPostBody(post);
  const civic = getPoliticalColors(resolvedTheme === "dark");
  const isOwner = Boolean(clerkId && post.user?.clerkId === clerkId);
  const postLevelLabel = formatPostLevel(post.levelValue, post.levelType);

  useEffect(() => {
    setLocalLikes(post.likes ?? []);
  }, [post._id, post.likes]);

  useEffect(() => {
    setCommentPost(post);
  }, [post]);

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
  const mediaViewerPosts = useMemo(() => {
    const postsWithMedia = (allPosts ?? []).filter(
      (item) => (item.media?.length ?? 0) > 0,
    );
    const hasCurrentPost = postsWithMedia.some((item) => item._id === post._id);
    return hasCurrentPost ? postsWithMedia : [post, ...postsWithMedia];
  }, [allPosts, post]);

  return (
    <>
      <motion.article
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18 }}
        className={cn(
          "relative isolate py-3 transition-colors",
          isHome ? "hover:bg-muted/30" : "hover:bg-accent/20",
        )}
        style={isHome ? { backgroundColor: civic.cardBg } : undefined}
      >
        <div className="flex items-center gap-2 px-4">
          <Link
            href={profileId ? `/profile/${profileId}` : "#"}
            className="shrink-0"
          >
            <PresenceAvatar
              userId={profileId}
              size={isHome ? 44 : 40}
              image={post.user?.image}
              fallback={authorName(post)}
              verified={post.user?.isVerified}
            />
          </Link>

          <div className="flex min-w-0 flex-1 items-center gap-x-1 overflow-hidden">
            <Link
              href={profileId ? `/profile/${profileId}` : "#"}
              className="truncate font-bold hover:opacity-80"
            >
              {authorName(post)}
            </Link>
            <PresenceLiveLabel userId={profileId} className="shrink-0" />
            {post.user?.isVerified && <VerifiedBadge size={15} />}
            {post.user?.nickName && (
              <span className="truncate text-[15px] text-muted-foreground">
                {formatNickHandle(post.user.nickName)}
              </span>
            )}
            {postLevelLabel ? (
              <span
                className="inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide"
                style={{
                  backgroundColor: civic.chipBg,
                  borderColor: civic.chipText,
                  color: civic.chipText,
                }}
              >
                <MapPin className="h-3 w-3" />
                {postLevelLabel}
              </span>
            ) : null}
          </div>

          {post.createdAt && (
            <time className="shrink-0 text-[13px] text-muted-foreground">
              {formatDistanceToNow(new Date(post.createdAt), {
                addSuffix: false,
              })}
            </time>
          )}

          <PostOptionsMenu post={post} isOwner={isOwner} />
        </div>

        {body ? (
          <CollapsiblePostBody body={body} accentColor={civic.chipText} />
        ) : null}

        {post.media && post.media.length > 0 && (
          <div
            className={cn(
              "mt-2 w-full overflow-hidden rounded-2xl bg-muted/30",
              post.media.length > 1 && "grid grid-cols-2 gap-1 p-1",
            )}
          >
            {post.media.slice(0, 4).map((url, i) => {
              const src = resolveMediaUrl(url) ?? url;
              return (
                <PostMediaTile
                  key={`${url}-${i}`}
                  src={src}
                  rounded={(post.media?.length ?? 0) > 1}
                  onClick={() => {
                    setMediaIndex(i);
                    setMediaOpen(true);
                  }}
                />
              );
            })}
          </div>
        )}

        <div className="mx-4 mt-2 flex justify-center">
          <div
            className="flex w-[80%] max-w-full items-center justify-between rounded-full px-4 py-1.5"
            style={{ backgroundColor: civic.actionBar }}
          >
              <ActionItem
                onClick={() => {
                  setCommentPost(post);
                  setCommentsOpen(true);
                }}
              >
                <div className="flex flex-row items-center gap-1 text-muted-foreground">
                  <MessageCircle className="h-[22px] w-[22px]" strokeWidth={2} />
                  <ActionCount count={post.commentCount} />
                </div>
              </ActionItem>

              <ActionItem
                onClick={() =>
                  toast.message("Recite — use mobile app for full quote flow")
                }
              >
                <div className="flex flex-row items-center gap-1 text-muted-foreground">
                  <Quote className="h-[22px] w-[22px]" strokeWidth={2} />
                  <ActionCount count={quoteCount} />
                </div>
              </ActionItem>

              <ActionItem onClick={() => void handleRecast()}>
                <div
                  className="flex flex-row items-center gap-1"
                  style={{ color: "var(--muted-foreground)" }}
                >
                  <Repeat2 className="h-[22px] w-[22px]" strokeWidth={2} />
                  <ActionCount count={recastCount} />
                </div>
              </ActionItem>

              <div className="relative overflow-visible">
                <ActionItem onClick={() => void handleLike()} active={liked}>
                  <div className="relative flex flex-row items-center gap-1">
                    <LikeBubbles burstKey={likeBurst} />
                    <motion.span
                      key={liked ? "liked" : "unliked"}
                      initial={{ scale: 1 }}
                      animate={{ scale: liked ? [1, 1.35, 1] : 1 }}
                      transition={{ duration: 0.35, ease: "easeOut" }}
                      className="relative flex flex-row items-center gap-1"
                    >
                      <Heart
                        className={cn(
                          "h-[22px] w-[22px]",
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
                  <Eye className="h-[22px] w-[22px]" strokeWidth={2} />
                  <ActionCount count={post.views} />
                </div>
              </ActionItem>
          </div>
        </div>
      </motion.article>

      <CommentModal
        post={commentPost}
        open={commentsOpen}
        onOpenChange={setCommentsOpen}
      />

      <MediaViewerModal
        open={mediaOpen}
        onOpenChange={setMediaOpen}
        media={post.media ?? []}
        initialIndex={mediaIndex}
        posts={mediaViewerPosts}
        initialPostId={post._id}
        onComment={(activePost) => {
          setCommentPost(activePost);
          setCommentsOpen(true);
        }}
      />
    </>
  );
}
