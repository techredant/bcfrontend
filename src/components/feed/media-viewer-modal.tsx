"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { ChevronLeft, ChevronRight, MapPin, X } from "lucide-react";
import {
  PostCommentIcon,
  PostLikeIcon,
  PostRecastIcon,
  PostReciteIcon,
  PostViewIcon,
} from "@/components/feed/post-action-icons";
import { useAuth } from "@/providers/auth-provider";
import { Button } from "@/components/ui/button";
import { ReciteModal } from "@/components/feed/recite-modal";
import { useSharePost } from "@/hooks/use-share-post";
import {
  PresenceAvatar,
  PresenceAudioLabel,
  PresenceLiveLabel,
} from "@/components/presence/presence-avatar";
import { VerifiedBadge } from "@/components/shared/VerifiedBadge";
import { apiPost } from "@/lib/api";
import {
  isAudioMedia,
  isVideoMedia,
  resolveMediaUrls,
  viewerMediaUrl,
} from "@/lib/media-utils";
import { cn, formatNickHandle } from "@/lib/utils";
import { postLevelLocationLabel } from "@/constants/political-theme";
import { getPostBody } from "@/components/feed/post-body";
import { MentionText } from "@/components/feed/mention-text";
import {
  PostTranslationBlock,
  usePostTranslation,
} from "@/components/feed/post-translation";
import { ShareAttribution } from "@/components/feed/shared-post-content";
import { useFeedStore } from "@/stores/feedStore";
import { useUserStore } from "@/stores/userStore";
import type { Post } from "@/types/post";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  media: string[];
  initialIndex?: number;
  posts?: Post[];
  initialPostId?: string;
  onComment?: (post: Post) => void;
};

export function MediaViewerModal({
  open,
  onOpenChange,
  media,
  initialIndex = 0,
  posts,
  initialPostId,
  onComment,
}: Props) {
  const { getToken, userId } = useAuth();
  const userDetails = useUserStore((s) => s.userDetails);
  const currentLevel = useUserStore((s) => s.currentLevel);
  const clerkId = userDetails?.clerkId ?? userId;
  const updateFeedPost = useFeedStore((s) => s.updatePost);
  const feedPosts = useFeedStore((s) => s.posts);
  const { handleRecite, handleRecast, incrementViews } = useSharePost();
  const [postOverrides, setPostOverrides] = useState<Record<string, Post>>({});
  const [reciteOpen, setReciteOpen] = useState(false);
  const [reciteLoading, setReciteLoading] = useState(false);
  const [recastLoading, setRecastLoading] = useState(false);
  const [engagedPosts, setEngagedPosts] = useState<
    Record<string, { recited?: boolean; reposted?: boolean }>
  >({});
  const basePostsWithMedia = useMemo(
    () => (posts ?? []).filter((post) => (post.media?.length ?? 0) > 0),
    [posts],
  );
  const postIdsKey = useMemo(
    () => basePostsWithMedia.map((post) => post._id).join("|"),
    [basePostsWithMedia],
  );
  const basePostsRef = useRef<Post[]>(basePostsWithMedia);
  const postsWithMedia = useMemo(
    () =>
      basePostsWithMedia.map((post) => postOverrides[post._id] ?? post),
    [basePostsWithMedia, postOverrides],
  );
  const [postIndex, setPostIndex] = useState(0);
  const [index, setIndex] = useState(initialIndex);
  const [fallbackSrc, setFallbackSrc] = useState<string | null>(null);
  const [verticalDirection, setVerticalDirection] = useState<"up" | "down" | null>(
    null,
  );
  const touchStartY = useRef<number | null>(null);
  const wheelLockedRef = useRef(false);

  const activePost = postsWithMedia[postIndex];
  const activeMedia = activePost?.media ?? media;
  const resolved = useMemo(() => resolveMediaUrls(activeMedia), [activeMedia]);

  useEffect(() => {
    basePostsRef.current = basePostsWithMedia;
  }, [basePostsWithMedia]);

  useEffect(() => {
    if (!open) return;

    const nextPostIndex = initialPostId
      ? basePostsRef.current.findIndex((post) => post._id === initialPostId)
      : -1;
    setPostIndex(nextPostIndex >= 0 ? nextPostIndex : 0);
    setIndex(initialIndex);
    setFallbackSrc(null);
    setVerticalDirection(null);
  }, [initialIndex, initialPostId, open, postIdsKey]);

  const current = resolved[index] ?? resolved[0] ?? null;
  const displaySrc = fallbackSrc ?? (current ? viewerMediaUrl(current) : null);
  useEffect(() => {
    setFallbackSrc(null);
  }, [current, index, postIndex]);

  const hasMultiple = resolved.length > 1;
  const canNavigatePosts = postsWithMedia.length > 1;
  const activeBody = activePost ? getPostBody(activePost) : "";
  const activeTranslation = usePostTranslation(activeBody);
  const activeShown =
    activeTranslation?.translated ? activeTranslation.text : activeBody;
  const activeAuthor = activePost?.user;
  const activeAuthorName = activeAuthor
    ? `${activeAuthor.firstName ?? ""} ${activeAuthor.lastName ?? ""}`.trim() ||
    activeAuthor.companyName ||
    activeAuthor.nickName ||
    "Member"
    : "Member";
  const activeProfileId = activeAuthor?.clerkId;
  const activeLevel = postLevelLocationLabel({
    postLevelType: activePost?.levelType,
    postLevelValue: activePost?.levelValue,
    viewerType: currentLevel?.type,
    viewerValue: currentLevel?.value,
    posterCountry: activePost?.user?.country,
  });
  const activeLikes = activePost?.likes ?? [];
  const activeLiked = Boolean(clerkId && activeLikes.includes(clerkId));
  const recastCount =
    typeof activePost?.recastCount === "number"
      ? activePost.recastCount
      : Array.isArray(activePost?.recasts)
        ? activePost.recasts.length
        : 0;
  const quoteCount =
    typeof activePost?.quoteCount === "number"
      ? activePost.quoteCount
      : Array.isArray(activePost?.recites)
        ? activePost.recites.length
        : 0;

  const applyPostUpdate = useCallback(
    (updated: Post) => {
      setPostOverrides((prev) => ({ ...prev, [updated._id]: updated }));
      updateFeedPost(updated);
    },
    [updateFeedPost],
  );

  const handleLikeActivePost = async () => {
    if (!activePost || !clerkId) return;

    const wasLiked = activeLiked;
    const optimisticLikes = wasLiked
      ? activeLikes.filter((id) => id !== clerkId)
      : [...activeLikes, clerkId];
    const optimisticCount = Math.max(
      0,
      (activePost.likesCount ?? activeLikes.length) + (wasLiked ? -1 : 1),
    );
    applyPostUpdate({
      ...activePost,
      likes: optimisticLikes,
      likesCount: optimisticCount,
      likedByMe: !wasLiked,
    });

    try {
      const token = await getToken();
      const updated = await apiPost<Post>(
        `/api/posts/${activePost._id}/like`,
        { userId: clerkId },
        token,
      );
      const resolvedLiked =
        updated.likedByMe ??
        Boolean(clerkId && (updated.likes ?? []).includes(clerkId));
      const resolvedCount =
        updated.likesCount ?? updated.likes?.length ?? optimisticCount;
      applyPostUpdate({
        ...activePost,
        likedByMe: resolvedLiked,
        likesCount: resolvedCount,
        likes: Array.isArray(updated.likes) ? updated.likes : optimisticLikes,
      });
    } catch (err) {
      console.error(err);
      applyPostUpdate(activePost);
    }
  };

  const activeEngagement = activePost
    ? engagedPosts[activePost._id]
    : undefined;
  const activeRecited = Boolean(activeEngagement?.recited);
  const activeRootId =
    activePost &&
      (activePost.type === "recast" || activePost.type === "recite") &&
      activePost.originalPostId
      ? String(activePost.originalPostId)
      : activePost?._id;
  const activeReposted = Boolean(
    activeEngagement?.reposted ||
    (clerkId &&
      activeRootId &&
      feedPosts.some(
        (p) =>
          p.type === "recast" &&
          p.userId === clerkId &&
          String(p.originalPostId || "") === String(activeRootId),
      )),
  );

  const openReciteForActivePost = () => {
    if (!activePost) return;
    setReciteOpen(true);
    void (async () => {
      const token = await getToken();
      await incrementViews(activePost._id, token);
    })();
  };

  const onReciteSubmit = async (text: string) => {
    if (!activePost) return false;
    setReciteLoading(true);
    const ok = await handleRecite(activePost, text);
    if (ok) {
      setEngagedPosts((prev) => ({
        ...prev,
        [activePost._id]: { ...prev[activePost._id], recited: true },
      }));
      const bumped = {
        ...activePost,
        quoteCount: (activePost.quoteCount ?? 0) + 1,
        reciteCount: (activePost.reciteCount ?? 0) + 1,
      };
      applyPostUpdate(bumped);
    }
    setReciteLoading(false);
    return ok;
  };

  const onRecastActivePost = async () => {
    if (!activePost || activeReposted || recastLoading) return;
    setRecastLoading(true);
    const ok = await handleRecast(activePost, "");
    if (ok) {
      setEngagedPosts((prev) => ({
        ...prev,
        [activePost._id]: { ...prev[activePost._id], reposted: true },
      }));
      applyPostUpdate({
        ...activePost,
        recastCount: (activePost.recastCount ?? 0) + 1,
      });
    }
    setRecastLoading(false);
  };

  const goPrev = () => {
    setIndex((i) => (i <= 0 ? resolved.length - 1 : i - 1));
  };

  const goNext = () => {
    setIndex((i) => (i >= resolved.length - 1 ? 0 : i + 1));
  };

  const goPost = useCallback(
    (direction: "next" | "prev") => {
      if (!canNavigatePosts) return;
      setVerticalDirection(direction === "next" ? "up" : "down");
      setPostIndex((i) =>
        direction === "next"
          ? i >= postsWithMedia.length - 1
            ? 0
            : i + 1
          : i <= 0
            ? postsWithMedia.length - 1
            : i - 1,
      );
      setIndex(0);
    },
    [canNavigatePosts, postsWithMedia.length],
  );

  const handleWheel = useCallback(
    (event: React.WheelEvent<HTMLDivElement>) => {
      if (!canNavigatePosts) return;
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX) || Math.abs(event.deltaY) < 28) {
        return;
      }
      event.preventDefault();
      if (wheelLockedRef.current) return;
      wheelLockedRef.current = true;
      goPost(event.deltaY > 0 ? "next" : "prev");
      window.setTimeout(() => {
        wheelLockedRef.current = false;
      }, 520);
    },
    [canNavigatePosts, goPost],
  );

  const handleTouchStart = (event: React.TouchEvent<HTMLDivElement>) => {
    touchStartY.current = event.touches[0]?.clientY ?? null;
  };

  const handleTouchEnd = (event: React.TouchEvent<HTMLDivElement>) => {
    if (!canNavigatePosts || touchStartY.current == null) return;
    const endY = event.changedTouches[0]?.clientY;
    if (endY == null) return;
    const distance = touchStartY.current - endY;
    touchStartY.current = null;
    if (Math.abs(distance) < 60) return;
    goPost(distance > 0 ? "next" : "prev");
  };

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft") goPrev();
      if (event.key === "ArrowRight") goNext();
      if (event.key === "ArrowUp") goPost("prev");
      if (event.key === "ArrowDown") goPost("next");
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  });

  if (!open) return null;

  return (
    <>
      <Dialog.Root open={open} onOpenChange={onOpenChange}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-70 bg-black/90 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
          <Dialog.Content
            className="fixed inset-0 z-70 flex flex-col outline-none"
            onWheel={handleWheel}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            <div className="flex items-center justify-between px-4 py-3">
              <Dialog.Title className="text-sm font-medium text-white/90">
                {canNavigatePosts
                  ? `Post ${postIndex + 1} / ${postsWithMedia.length} · ${index + 1} / ${resolved.length}`
                  : hasMultiple
                    ? `${index + 1} / ${resolved.length}`
                    : "Media"}
              </Dialog.Title>
              <Dialog.Close asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-white hover:bg-white/10"
                  aria-label="Close"
                >
                  <X className="h-5 w-5" />
                </Button>
              </Dialog.Close>
            </div>

            <div className="relative flex min-h-0 flex-1 items-center justify-center px-4 pb-6">
              {canNavigatePosts && (
                <div className="pointer-events-none absolute top-2 z-10 rounded-full bg-black/45 px-3 py-1 text-xs font-medium text-white/80">
                  Scroll up/down for posts
                </div>
              )}

              {hasMultiple && (
                <button
                  type="button"
                  onClick={goPrev}
                  className="absolute left-2 z-10 rounded-full bg-black/50 p-2 text-white hover:bg-black/70"
                  aria-label="Previous"
                >
                  <ChevronLeft className="h-6 w-6" />
                </button>
              )}

              <div className="relative h-full w-full">
                <div
                  key={`${activePost?._id ?? "single"}-${index}`}
                  className={cn(
                    "flex h-full min-h-0 max-h-full max-w-full items-center justify-center transition-all duration-300 ease-out",
                    verticalDirection === "up" && "animate-in slide-in-from-bottom-8 fade-in-0",
                    verticalDirection === "down" && "animate-in slide-in-from-top-8 fade-in-0",
                  )}
                >
                  {displaySrc && isVideoMedia(displaySrc) ? (
                    <video
                      key={displaySrc}
                      src={displaySrc}
                      controls
                      autoPlay
                      className="max-h-[calc(100vh-8rem)] max-w-full rounded-lg object-contain"
                    />
                  ) : displaySrc && isAudioMedia(displaySrc) ? (
                    <audio
                      key={displaySrc}
                      src={displaySrc}
                      controls
                      autoPlay
                      className="w-full max-w-md"
                    />
                  ) : displaySrc ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      key={displaySrc}
                      src={displaySrc}
                      alt=""
                      onError={() => {
                        if (!current) return;
                        const full = viewerMediaUrl(current);
                        if (displaySrc !== full) setFallbackSrc(full);
                      }}
                      className="h-full max-h-[calc(100vh-8rem)] w-full max-w-full object-contain"
                    />
                  ) : (
                    <p className="text-sm text-white/70">Media unavailable</p>
                  )}
                </div>

                {activePost ? (
                  <>
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-linear-to-t from-black/85 via-black/35 to-transparent" />

                    <aside className="absolute bottom-5 left-4 right-24 max-w-2xl text-white sm:left-8 sm:right-32">
                      <ShareAttribution post={activePost} tone="overlay" />
                      <div className="flex items-center gap-3">
                        <Link
                          href={activeProfileId ? `/profile/${activeProfileId}` : "#"}
                          onClick={() => onOpenChange(false)}
                          className="shrink-0"
                        >
                          <PresenceAvatar
                            userId={activeProfileId}
                            size={44}
                            image={activeAuthor?.image}
                            fallback={activeAuthorName}
                            verified={activeAuthor?.isVerified}
                          />
                        </Link>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1">
                            <Link
                              href={activeProfileId ? `/profile/${activeProfileId}` : "#"}
                              onClick={() => onOpenChange(false)}
                              className="truncate font-bold drop-shadow hover:underline"
                            >
                              {activeAuthorName}
                            </Link>
                            <PresenceLiveLabel userId={activeProfileId} />
                            <PresenceAudioLabel userId={activeProfileId} />
                            {activeAuthor?.isVerified && <VerifiedBadge size={14} />}
                          </div>
                          <div className="flex flex-wrap items-center gap-1 text-xs text-white/70">
                            {activeAuthor?.nickName ? (
                              <span>{formatNickHandle(activeAuthor.nickName)}</span>
                            ) : null}
                            {activePost.createdAt ? (
                              <span>
                                {activeAuthor?.nickName ? "· " : ""}
                                {formatDistanceToNow(new Date(activePost.createdAt), {
                                  addSuffix: false,
                                })}
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </div>

                      {activeLevel ? (
                        <div className="mt-2 inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/35 px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wide text-white/85 backdrop-blur">
                          <MapPin className="h-3 w-3" />
                          {activeLevel}
                        </div>
                      ) : null}

                      {activeShown ? (
                        <div className="mt-2">
                          <p className="line-clamp-4 whitespace-pre-wrap text-sm leading-relaxed text-white drop-shadow">
                            <MentionText
                              text={activeShown}
                              mentions={activePost?.mentions}
                              mentionClassName="font-bold text-sky-300 hover:underline"
                            />
                          </p>
                          {activeTranslation?.translated && activeTranslation.sourceName ? (
                            <PostTranslationBlock
                              original={activeBody}
                              sourceName={activeTranslation.sourceName}
                              mentions={activePost?.mentions}
                              actionColor="#6CB4EE"
                              overlay
                            />
                          ) : null}
                        </div>
                      ) : null}
                    </aside>

                    <div className="absolute bottom-10 right-3 z-20 flex flex-col items-center gap-3 text-white sm:right-6">
                      <button
                        type="button"
                        onClick={() => {
                          if (!activePost) return;
                          onOpenChange(false);
                          window.setTimeout(() => onComment?.(activePost), 0);
                        }}
                        className="flex flex-col items-center gap-1 rounded-full text-white drop-shadow hover:scale-105"
                      >
                        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-black/45 backdrop-blur">
                          <PostCommentIcon size={22} className="text-white" />
                        </span>
                        <span className="text-xs font-bold">{activePost.commentCount ?? 0}</span>
                      </button>
                      <button
                        type="button"
                        onClick={openReciteForActivePost}
                        className={cn(
                          "flex flex-col items-center gap-1 rounded-full drop-shadow hover:scale-105",
                          activeRecited ? "text-primary" : "text-white",
                        )}
                      >
                        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-black/45 backdrop-blur">
                          <PostReciteIcon
                            size={22}
                            active={activeRecited}
                            className={!activeRecited ? "text-white" : undefined}
                          />
                        </span>
                        <span className="text-xs font-bold">{quoteCount}</span>
                      </button>
                      <button
                        type="button"
                        disabled={activeReposted || recastLoading}
                        onClick={() => void onRecastActivePost()}
                        className={cn(
                          "flex flex-col items-center gap-1 rounded-full drop-shadow hover:scale-105 disabled:opacity-50",
                          activeReposted ? "text-primary" : "text-white",
                        )}
                      >
                        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-black/45 backdrop-blur">
                          <PostRecastIcon
                            size={22}
                            active={activeReposted}
                            className={!activeReposted ? "text-white" : undefined}
                          />
                        </span>
                        <span className="text-xs font-bold">{recastCount}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleLikeActivePost()}
                        className={cn(
                          "flex flex-col items-center gap-1 rounded-full drop-shadow hover:scale-105",
                          activeLiked ? "text-[#E0245E]" : "text-white",
                        )}
                      >
                        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-black/45 backdrop-blur">
                          <PostLikeIcon
                            size={22}
                            active={activeLiked}
                            className={!activeLiked ? "text-white" : undefined}
                          />
                        </span>
                        <span className="text-xs font-bold">{activeLikes.length}</span>
                      </button>
                      <div className="flex flex-col items-center gap-1 rounded-full text-white/70 drop-shadow">
                        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-black/45 backdrop-blur">
                          <PostViewIcon size={22} className="text-white" />
                        </span>
                        <span className="text-xs font-bold">{activePost.views ?? 0}</span>
                      </div>
                    </div>
                  </>
                ) : null}
              </div>

              {hasMultiple && (
                <button
                  type="button"
                  onClick={goNext}
                  className="absolute right-20 z-10 rounded-full bg-black/50 p-2 text-white hover:bg-black/70 sm:right-24"
                  aria-label="Next"
                >
                  <ChevronRight className="h-6 w-6" />
                </button>
              )}
            </div>

            {hasMultiple && (
              <div className="flex justify-center gap-1.5 pb-4">
                {resolved.map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setIndex(i)}
                    className={cn(
                      "h-2 w-2 rounded-full transition-colors",
                      i === index ? "bg-white" : "bg-white/35",
                    )}
                    aria-label={`View image ${i + 1}`}
                  />
                ))}
              </div>
            )}

            {canNavigatePosts && (
              <div className="pb-4 text-center text-xs text-white/45">
                Use wheel, swipe up/down, or arrow keys to change posts
              </div>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {activePost ? (
        <ReciteModal
          open={reciteOpen}
          onOpenChange={setReciteOpen}
          post={activePost}
          loading={reciteLoading}
          onSubmit={onReciteSubmit}
        />
      ) : null}
    </>
  );
}
