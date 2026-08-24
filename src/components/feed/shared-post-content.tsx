"use client";

import Link from "next/link";
import { Megaphone, Mic } from "lucide-react";
import { PostMediaTile } from "@/components/feed/post-media-tile";
import { ModerationMediaBlurOverlay } from "@/components/feed/moderation-media-blur";
import { getOriginalStatement } from "@/components/feed/post-body";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { MAX_FEED_MEDIA_TILES } from "@/constants/post-media";
import { formatNickHandle, cn } from "@/lib/utils";
import type { Post } from "@/types/post";

type SharedPostEmbedProps = {
  post: Post;
  onMediaClick?: (index: number) => void;
  blurSensitive?: boolean;
};

export function SharedPostEmbed({
  post,
  onMediaClick,
  blurSensitive = false,
}: SharedPostEmbedProps) {
  const mediaList =
    (post.reciteMedia as string[] | undefined)?.length
      ? (post.reciteMedia as string[])
      : (post.media ?? []);
  const originalText = getOriginalStatement(post);
  const authorName =
    (post.reciteFirstName as string | undefined) ||
    (post.reciteCompanyName as string | undefined) ||
    "Member";
  const authorHandle = formatNickHandle(post.reciteNickName as string | undefined);
  const authorImage = post.reciteImage as string | undefined;
  const authorId = post.reciteUserId as string | undefined;

  const mediaGrid =
    mediaList.length > 0 ? (
      <div
        className={cn(
          "mt-2 grid gap-0.5",
          mediaList.length > 1 ? "grid-cols-2" : "grid-cols-1",
        )}
      >
        {mediaList.slice(0, MAX_FEED_MEDIA_TILES).map((url, i, tiles) => {
          const overflow =
            i === MAX_FEED_MEDIA_TILES - 1 &&
            mediaList.length > MAX_FEED_MEDIA_TILES
              ? mediaList.length - MAX_FEED_MEDIA_TILES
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
                  "w-full",
                  mediaList.length === 1 ? "aspect-[4/3]" : "aspect-square",
                  isLastRowSingle && tiles.length > 1 && "aspect-[2/1]",
                )}
                onClick={
                  blurSensitive ? undefined : () => onMediaClick?.(i)
                }
              />
              {overflow > 0 && !blurSensitive ? (
                <span className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-xl bg-black/60 text-xl font-extrabold text-white">
                  +{overflow}
                </span>
              ) : null}
            </div>
          );
        })}
      </div>
    ) : null;

  return (
    <div className="mx-4 mt-2 rounded-2xl border border-border bg-card p-3">
      <div className="mb-2 flex items-center gap-2">
        <Link href={authorId ? `/profile/${authorId}` : "#"} className="shrink-0">
          <Avatar className="h-6 w-6">
            {authorImage ? <AvatarImage src={authorImage} alt="" /> : null}
            <AvatarFallback className="text-[10px]">
              {authorName[0]}
            </AvatarFallback>
          </Avatar>
        </Link>
        <div className="min-w-0 leading-tight">
          <p className="truncate text-[10px] font-bold">{authorName}</p>
          {authorHandle ? (
            <p className="truncate text-[9px] text-muted-foreground">
              {authorHandle}
            </p>
          ) : null}
        </div>
      </div>

      {originalText ? (
        <p className="text-xs italic leading-relaxed text-foreground/90 line-clamp-3">
          {originalText}
        </p>
      ) : null}

      {mediaGrid && blurSensitive ? (
        <ModerationMediaBlurOverlay notice={post.moderationPublic?.notice}>
          {mediaGrid}
        </ModerationMediaBlurOverlay>
      ) : (
        mediaGrid
      )}
    </div>
  );
}

export function ShareAttribution({
  post,
  tone = "default",
}: {
  post: Post;
  tone?: "default" | "overlay";
}) {
  const type = post.type as string | undefined;
  const sharerId = post.user?.clerkId;
  const sharerNick = post.user?.nickName;

  if (type !== "recite" && type !== "recast") return null;

  const Icon = type === "recite" ? Mic : Megaphone;
  const label = type === "recite" ? "Recited by" : "Recasted by";
  const isOverlay = tone === "overlay";

  return (
    <div
      className={
        isOverlay
          ? "mb-2 flex items-center gap-1.5 text-xs text-white/75"
          : "mx-4 mt-2 flex items-center gap-1.5 text-xs text-muted-foreground"
      }
    >
      <Icon
        className={
          isOverlay
            ? "h-3.5 w-3.5 shrink-0 text-white/90"
            : "h-3.5 w-3.5 shrink-0 text-primary"
        }
      />
      <span>
        {label}{" "}
        {sharerId && sharerNick ? (
          <Link
            href={`/profile/${sharerId}`}
            className={
              isOverlay
                ? "font-bold text-white hover:underline"
                : "font-bold text-primary hover:underline"
            }
          >
            {formatNickHandle(sharerNick)}
          </Link>
        ) : (
          "a member"
        )}
      </span>
    </div>
  );
}
