"use client";

import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import {
  MapPin,
  UsersRound,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/providers/auth-provider";
import { useTheme } from "next-themes";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { apiPost } from "@/lib/api";
import { cn, formatNickHandle } from "@/lib/utils";
import { getPoliticalColors, postLevelLocationLabel } from "@/constants/political-theme";
import { appearanceIsDark } from "@/constants/appearance-themes";
import { useUserStore } from "@/stores/userStore";
import {
  PresenceAvatar,
  PresenceAudioLabel,
  PresenceLiveLabel,
} from "@/components/presence/presence-avatar";
import { VerifiedBadge } from "@/components/shared/VerifiedBadge";
import { ProfileLink } from "@/components/profile/profile-link";
import { profileSeedFrom } from "@/lib/profile-cache";
import { getPostBody } from "@/components/feed/post-body";
import { MentionText } from "@/components/feed/mention-text";
import {
  PostTranslationBlock,
  usePostTranslation,
} from "@/components/feed/post-translation";
import { ReciteModal } from "@/components/feed/recite-modal";
import {
  SharedPostEmbed,
  ShareAttribution,
} from "@/components/feed/shared-post-content";
import {
  ModerationMediaBlurOverlay,
  shouldBlurModerationMedia,
} from "@/components/feed/moderation-media-blur";
import { creatorModerationBanner } from "@/lib/post-moderation";
import { useSharePost } from "@/hooks/use-share-post";
import { CommentModal } from "@/components/feed/comment-modal";
import { MediaViewerModal } from "@/components/feed/media-viewer-modal";
import { PostMediaTile } from "@/components/feed/post-media-tile";
import { PostOptionsMenu } from "@/components/feed/post-options-menu";
import {
  PostCommentIcon,
  PostLikeIcon,
  PostRecastIcon,
  PostReciteIcon,
  PostViewIcon,
} from "@/components/feed/post-action-icons";
import type { Post } from "@/types/post";
import { MAX_FEED_MEDIA_TILES } from "@/constants/post-media";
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
        "flex shrink-0 items-center justify-center rounded-full px-1.5 py-0.5 transition-colors hover:bg-muted/40 disabled:opacity-50",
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
  mentions,
}: {
  body: string;
  accentColor: string;
  mentions?: Post["mentions"];
}) {
  const [expanded, setExpanded] = useState(false);
  const textRef = useRef<HTMLParagraphElement>(null);
  const [showToggle, setShowToggle] = useState(false);
  const translation = usePostTranslation(body);
  const shown = translation?.translated ? translation.text : body;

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
  }, [shown]);

  useEffect(() => {
    measureClamp();
  }, [shown, expanded, measureClamp]);

  useEffect(() => {
    const el = textRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => measureClamp());
    observer.observe(el);
    return () => observer.disconnect();
  }, [measureClamp]);

  return (
    <div className="mt-0.5 px-4">
      <p
        ref={textRef}
        className={cn(
          "whitespace-pre-wrap text-[15px] leading-snug",
          !expanded && "line-clamp-4",
        )}
      >
        <MentionText text={shown} mentions={mentions} />
      </p>
      {showToggle ? (
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="mt-0.5 text-sm font-semibold hover:opacity-80"
          style={{ color: accentColor }}
        >
          {expanded ? "Show less" : "Show more"}
        </button>
      ) : null}
      {translation?.translated && translation.sourceName ? (
        <PostTranslationBlock
          original={body}
          sourceName={translation.sourceName}
          mentions={mentions}
          actionColor={accentColor}
        />
      ) : null}
    </div>
  );
}

function topicLabel(topic: string) {
  if (topic === "tech") return "Tech Kenya";
  if (topic === "community") return "Nairobi Community";
  if (topic === "developers") return "Developers";
  if (topic === "startups") return "Startups";
  return topic;
}

export function PostCard({ post, variant = "default", allPosts }: PostCardProps) {
  const { theme, resolvedTheme } = useTheme();
  const { getToken, userId } = useAuth();
  const userDetails = useUserStore((s) => s.userDetails);
  const currentLevel = useUserStore((s) => s.currentLevel);
  const clerkId = userDetails?.clerkId ?? userId;
  const updatePost = useFeedStore((s) => s.updatePost);
  const prependPost = useFeedStore((s) => s.prependPost);
  const { handleRecite, handleRecast, incrementViews } = useSharePost();
  const [liked, setLiked] = useState(
    () =>
      Boolean(post.likedByMe) ||
      Boolean(clerkId && (post.likes ?? []).includes(clerkId)),
  );
  const [likeCount, setLikeCount] = useState(
    () => post.likesCount ?? post.likes?.length ?? 0,
  );
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentPost, setCommentPost] = useState<Post>(post);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [mediaIndex, setMediaIndex] = useState(0);
  const [reciteOpen, setReciteOpen] = useState(false);
  const [reciteLoading, setReciteLoading] = useState(false);
  const [recited, setRecited] = useState(false);
  const [reposted, setReposted] = useState(false);
  const [recastLoading, setRecastLoading] = useState(false);
  const feedPosts = useFeedStore((s) => s.posts);
  const isHome = variant === "home";
  const postType = post.type as string | undefined;
  const isRecitePost = postType === "recite";
  const body = getPostBody(post);
  const civic = getPoliticalColors(appearanceIsDark(theme, resolvedTheme));
  const isOwner = Boolean(
    clerkId &&
    (post.user?.clerkId === clerkId || post.userId === clerkId),
  );
  const creatorBanner = creatorModerationBanner(post, clerkId);
  const postLevelLabel = postLevelLocationLabel({
    postLevelType: post.levelType,
    postLevelValue: post.levelValue,
    viewerType: currentLevel?.type,
    viewerValue: currentLevel?.value,
    posterCountry: post.user?.country,
  });
  const rootPostId =
    (postType === "recast" || postType === "recite") && post.originalPostId
      ? String(post.originalPostId)
      : post._id;
  const alreadyRecasted = Boolean(
    clerkId &&
    (reposted ||
      feedPosts.some(
        (p) =>
          p.type === "recast" &&
          p.userId === clerkId &&
          String(p.originalPostId || "") === String(rootPostId),
      )),
  );
  const blurSensitiveMedia =
    shouldBlurModerationMedia(post.moderationPublic?.state) ||
    Boolean(creatorBanner?.blocked);
  const hasFeedMedia = Boolean(post.media && post.media.length > 0);
  const publicModState = String(post.moderationPublic?.state || "").toLowerCase();
  const showModerationTextBanner =
    !creatorBanner &&
    publicModState !== "under_review" &&
    Boolean(
      post.moderationPublic?.notice ||
      (publicModState &&
        ["warned", "limited", "removed", "hidden"].includes(publicModState)),
    ) &&
    !(blurSensitiveMedia && hasFeedMedia && !isRecitePost);

  useEffect(() => {
    setLiked(
      Boolean(post.likedByMe) ||
      Boolean(clerkId && (post.likes ?? []).includes(clerkId)),
    );
    setLikeCount(post.likesCount ?? post.likes?.length ?? 0);
  }, [post._id, post.likes, post.likesCount, post.likedByMe, clerkId]);

  useEffect(() => {
    setCommentPost(post);
  }, [post]);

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
    const nextLiked = !wasLiked;
    const nextCount = Math.max(0, likeCount + (wasLiked ? -1 : 1));
    const nextLikes = wasLiked
      ? (post.likes ?? []).filter((id) => id !== clerkId)
      : [...(post.likes ?? []), clerkId];

    setLiked(nextLiked);
    setLikeCount(nextCount);
    updatePost({
      ...post,
      likedByMe: nextLiked,
      likesCount: nextCount,
      likes: nextLikes,
    });

    try {
      const token = await getToken();
      const updated = await apiPost<Post>(
        `/api/posts/${post._id}/like`,
        { userId: clerkId },
        token,
      );
      const resolvedLiked =
        updated.likedByMe ??
        Boolean(clerkId && (updated.likes ?? []).includes(clerkId));
      const resolvedCount = updated.likesCount ?? updated.likes?.length ?? nextCount;
      setLiked(resolvedLiked);
      setLikeCount(resolvedCount);
      updatePost({
        ...post,
        likedByMe: resolvedLiked,
        likesCount: resolvedCount,
        likes: Array.isArray(updated.likes) ? updated.likes : nextLikes,
      });
    } catch (err) {
      console.error(err);
      setLiked(wasLiked);
      setLikeCount(likeCount);
      updatePost(post);
    }
  };

  const openReciteModal = () => {
    setReciteOpen(true);
    void (async () => {
      const token = await getToken();
      await incrementViews(post._id, token);
    })();
  };

  const onReciteSubmit = async (text: string) => {
    setReciteLoading(true);
    const ok = await handleRecite(post, text);
    if (ok) setRecited(true);
    setReciteLoading(false);
    return ok;
  };

  const onRecast = async () => {
    if (alreadyRecasted || recastLoading) return;
    setRecastLoading(true);
    const ok = await handleRecast(post, "");
    if (ok) setReposted(true);
    setRecastLoading(false);
  };

  const profileId = post.user?.clerkId;
  const authorSeed = profileSeedFrom(post.user);
  const mediaViewerPosts = useMemo(() => {
    const postsWithMedia = (allPosts ?? []).filter(
      (item) => (item.media?.length ?? 0) > 0,
    );
    const hasCurrentPost = postsWithMedia.some((item) => item._id === post._id);
    return hasCurrentPost ? postsWithMedia : [post, ...postsWithMedia];
  }, [allPosts, post]);

  const shareGroupToHome = async () => {
    if (!clerkId || post.groupLabel?.privacy !== "public" || !post.groupId) return;
    try {
      const token = await getToken();
      const created = await apiPost<Post>(
        "/api/posts",
        {
          userId: clerkId,
          type: "recast",
          originalPostId: post._id,
          shareToHome: true,
          caption: post.caption || "",
          levelType: currentLevel?.type || post.levelType || "home",
          levelValue: currentLevel?.value || post.levelValue || "Home",
        },
        token,
      );
      prependPost(created);
      toast.success("Shared to Home");
    } catch (err) {
      console.error(err);
      toast.error("This group doesn't allow sharing to Home");
    }
  };

  const groupName = post.groupId ? post.groupLabel?.name?.trim() : "";

  return (
    <>
      <motion.article
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18 }}
        className={cn(
          "relative isolate transition-colors",
          isHome ? "py-1.5 hover:bg-muted/30" : "py-2 hover:bg-accent/20",
        )}
      >
        {groupName ? (
          <div className="mb-1 flex items-center justify-between gap-2 px-4">
            <Link
              href={`/groups/${post.groupId}`}
              className="inline-flex min-w-0 items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
            >
              <UsersRound className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{groupName}</span>
              {post.topic ? (
                <span className="shrink-0 text-[11px] font-medium text-muted-foreground">
                  {topicLabel(post.topic)}
                </span>
              ) : null}
            </Link>
            {post.groupLabel?.privacy === "public" ? (
              <button
                type="button"
                onClick={() => void shareGroupToHome()}
                className="shrink-0 text-[11px] font-semibold text-muted-foreground hover:text-foreground"
              >
                Share to Home
              </button>
            ) : null}
          </div>
        ) : null}
        <div className="flex items-center gap-1.5 px-4">
          <ProfileLink
            userId={profileId}
            seed={authorSeed}
            className="shrink-0"
          >
            <PresenceAvatar
              userId={profileId}
              size={40}
              image={post.user?.image}
              fallback={authorName(post)}
              verified={post.user?.isVerified}
            />
          </ProfileLink>

          <div className="flex min-w-0 flex-1 items-center gap-x-1 overflow-hidden">
            <ProfileLink
              userId={profileId}
              seed={authorSeed}
              className="truncate font-bold hover:opacity-80"
            >
              {authorName(post)}
            </ProfileLink>
            <PresenceLiveLabel userId={profileId} className="shrink-0" />
            <PresenceAudioLabel userId={profileId} className="shrink-0" />
            {post.user?.isVerified && (
              <VerifiedBadge size={15} verificationType={post.user.verificationType} />
            )}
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

        {creatorBanner ? (
          <div
            className={
              creatorBanner.blocked
                ? "mx-4 mt-2 rounded-xl border border-red-500/35 bg-red-500/10 px-3 py-2 text-sm"
                : "mx-4 mt-2 rounded-xl border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-sm text-amber-900 dark:text-amber-200"
            }
          >
            <p className="font-medium">{creatorBanner.title}</p>
            <p className="mt-0.5 text-[13px] opacity-90">{creatorBanner.body}</p>
          </div>
        ) : null}

        {showModerationTextBanner ? (
          <div className="mx-4 mt-2 rounded-xl border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-sm text-amber-900 dark:text-amber-200">
            <p className="font-medium">
              {post.moderationPublic?.state === "removed"
                ? "Post removed"
                : post.moderationPublic?.state === "limited"
                  ? "Limited distribution"
                  : "Content warning"}
            </p>
            <p className="mt-0.5 text-[13px] opacity-90">
              {post.moderationPublic?.notice ||
                "This post has been flagged for violating our Community Guidelines."}
            </p>
          </div>
        ) : null}

        {post.availability === "unavailable" &&
          post.moderationPublic?.state === "removed" ? (
          <p className="px-4 pt-3 text-sm text-muted-foreground">
            This post is no longer available.
          </p>
        ) : null}

        {body && post.availability !== "unavailable" ? (
          <CollapsiblePostBody
            body={body}
            accentColor={civic.chipText}
            mentions={post.mentions}
          />
        ) : null}

        {isRecitePost ? (
          <SharedPostEmbed
            post={post}
            blurSensitive={blurSensitiveMedia}
            onMediaClick={(i) => {
              if (blurSensitiveMedia) return;
              setMediaIndex(i);
              setMediaOpen(true);
            }}
          />
        ) : null}

        <ShareAttribution post={post} />

        {!isRecitePost && hasFeedMedia ? (
          <div className="mt-2 w-full px-4">
            {blurSensitiveMedia ? (
              <ModerationMediaBlurOverlay
                notice={post.moderationPublic?.notice}
              >
                <div
                  className={cn(
                    "w-full",
                    post.media!.length > 1
                      ? "grid grid-cols-2 gap-1"
                      : "grid grid-cols-1",
                  )}
                >
                  {post.media!.slice(0, MAX_FEED_MEDIA_TILES).map((url, i, tiles) => {
                    const isLastRowSingle =
                      tiles.length % 2 === 1 && i === tiles.length - 1;
                    return (
                      <div
                        key={`${url}-${i}`}
                        className={cn(
                          "relative",
                          isLastRowSingle && tiles.length > 1 && "col-span-2",
                        )}
                      >
                        <PostMediaTile
                          src={url}
                          fit="cover"
                          rounded
                          className={cn(
                            "overflow-hidden rounded-xl",
                            post.media!.length === 1 &&
                            "aspect-[4/3] max-h-[420px]",
                            post.media!.length > 1 &&
                            (isLastRowSingle
                              ? "aspect-[2/1] max-h-[280px]"
                              : "aspect-square"),
                          )}
                          onClick={() => {
                            setMediaIndex(i);
                            setMediaOpen(true);
                          }}
                        />
                      </div>
                    );
                  })}
                </div>
              </ModerationMediaBlurOverlay>
            ) : (
              <div
                className={cn(
                  "w-full",
                  post.media!.length > 1
                    ? "grid grid-cols-2 gap-1"
                    : "grid grid-cols-1",
                )}
              >
                {post.media!.slice(0, MAX_FEED_MEDIA_TILES).map((url, i, tiles) => {
                  const overflow =
                    i === MAX_FEED_MEDIA_TILES - 1 &&
                      post.media!.length > MAX_FEED_MEDIA_TILES
                      ? post.media!.length - MAX_FEED_MEDIA_TILES
                      : 0;
                  const isLastRowSingle =
                    tiles.length % 2 === 1 && i === tiles.length - 1;

                  return (
                    <div
                      key={`${url}-${i}`}
                      className={cn(
                        "relative",
                        isLastRowSingle && tiles.length > 1 && "col-span-2",
                      )}
                    >
                      <PostMediaTile
                        src={url}
                        fit="cover"
                        rounded
                        className={cn(
                          "overflow-hidden rounded-xl",
                          post.media!.length === 1 &&
                          "aspect-[4/3] max-h-[420px]",
                          post.media!.length > 1 &&
                          (isLastRowSingle
                            ? "aspect-[2/1] max-h-[280px]"
                            : "aspect-square"),
                        )}
                        onClick={() => {
                          setMediaIndex(i);
                          setMediaOpen(true);
                        }}
                      />
                      {overflow > 0 ? (
                        <span className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-xl bg-black/60 text-2xl font-extrabold text-white">
                          +{overflow}
                        </span>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : null}

        <div className="mt-1 flex justify-center px-4">
          <div className="flex items-center gap-5 sm:gap-6">
            <ActionItem
              onClick={() => {
                setCommentPost(post);
                setCommentsOpen(true);
              }}
            >
              <div className="flex flex-row items-center gap-1 text-muted-foreground">
                <PostCommentIcon />
                <ActionCount count={post.commentCount} />
              </div>
            </ActionItem>

            <ActionItem onClick={openReciteModal} active={recited}>
              <div
                className={cn(
                  "flex flex-row items-center gap-1",
                  recited ? "text-primary" : "text-muted-foreground",
                )}
              >
                <PostReciteIcon active={recited} activeColor={civic.chipText} />
                <ActionCount count={quoteCount} />
              </div>
            </ActionItem>

            <ActionItem
              onClick={() => void onRecast()}
              disabled={alreadyRecasted || recastLoading}
              active={alreadyRecasted}
            >
              <div
                className={cn(
                  "flex flex-row items-center gap-1",
                  alreadyRecasted ? "text-primary" : "text-muted-foreground",
                )}
              >
                <PostRecastIcon active={alreadyRecasted} activeColor={civic.chipText} />
                <ActionCount count={recastCount} />
              </div>
            </ActionItem>

            <ActionItem onClick={() => void handleLike()} active={liked}>
              <div
                className={cn(
                  "flex flex-row items-center gap-1",
                  liked ? "text-[#E0245E]" : "text-muted-foreground",
                )}
              >
                <PostLikeIcon active={liked} />
                <ActionCount count={likeCount} />
              </div>
            </ActionItem>

            <ActionItem disabled>
              <div className="flex flex-row items-center gap-1 text-muted-foreground">
                <PostViewIcon />
                <ActionCount count={post.views} />
              </div>
            </ActionItem>
          </div>
        </div>
      </motion.article>

      <ReciteModal
        open={reciteOpen}
        onOpenChange={setReciteOpen}
        post={post}
        loading={reciteLoading}
        onSubmit={onReciteSubmit}
      />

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
