"use client";

import { AiFillHeart } from "react-icons/ai";
import { FiEye, FiHeart, FiMessageCircle } from "react-icons/fi";
import { LuMessageSquareQuote, LuRefreshCw } from "react-icons/lu";
import { cn } from "@/lib/utils";

/** Matches mobile PostCard civic engagement bar (`PostCard.tsx`). */
export const POST_LIKE_COLOR = "#E0245E";
export const POST_ACTION_ICON_SIZE = 20;

type IconProps = {
  className?: string;
  size?: number;
  active?: boolean;
  activeColor?: string;
};

export function PostCommentIcon({
  className,
  size = POST_ACTION_ICON_SIZE,
}: IconProps) {
  return (
    <FiMessageCircle
      size={size}
      className={cn("shrink-0 text-muted-foreground", className)}
    />
  );
}

/** MaterialCommunityIcons `comment-quote-outline` → Lucide message-square-quote. */
export function PostReciteIcon({
  className,
  size = POST_ACTION_ICON_SIZE,
  active,
  activeColor,
}: IconProps) {
  return (
    <LuMessageSquareQuote
      size={size}
      className={cn("shrink-0", !active && "text-muted-foreground", className)}
      color={active ? activeColor : undefined}
    />
  );
}

/** Entypo `cycle` → refresh-cw circular arrows. */
export function PostRecastIcon({
  className,
  size = POST_ACTION_ICON_SIZE,
  active,
  activeColor,
}: IconProps) {
  return (
    <LuRefreshCw
      size={size}
      className={cn("shrink-0", !active && "text-muted-foreground", className)}
      color={active ? activeColor : undefined}
    />
  );
}

export function PostLikeIcon({
  className,
  size = POST_ACTION_ICON_SIZE,
  active,
}: IconProps) {
  if (active) {
    return (
      <AiFillHeart
        size={size}
        className={cn("shrink-0", className)}
        color={POST_LIKE_COLOR}
      />
    );
  }
  return (
    <FiHeart
      size={size}
      className={cn("shrink-0 text-muted-foreground", className)}
    />
  );
}

export function PostViewIcon({
  className,
  size = POST_ACTION_ICON_SIZE,
}: IconProps) {
  return (
    <FiEye size={size} className={cn("shrink-0 text-muted-foreground", className)} />
  );
}
