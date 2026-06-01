"use client";

import { Music } from "lucide-react";
import { PostMediaTile } from "@/components/feed/post-media-tile";
import { resolveMediaUrl } from "@/lib/media-utils";
import type { MediaGalleryGroup } from "@/lib/media-gallery";

type Props = {
  group: MediaGalleryGroup;
  onPress: (postId: string, mediaIndex: number) => void;
};

export function MediaGalleryTile({ group, onPress }: Props) {
  const cover = group.items[0];
  if (!cover) return null;

  const src = resolveMediaUrl(cover.uri) ?? cover.uri;
  const showCount = group.items.length > 1;
  const isAudio = cover.kind === "audio";

  return (
    <div className="relative aspect-square overflow-hidden rounded-[10px] bg-muted">
      {isAudio ? (
        <button
          type="button"
          onClick={() => onPress(cover.postId, cover.mediaIndex)}
          className="flex h-full w-full cursor-pointer flex-col items-center justify-center bg-gradient-to-br from-[#1a1a2e] via-[#16213e] to-[#0f3460]"
          aria-label="Play audio"
        >
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white/10">
            <Music className="h-7 w-7 text-white" />
          </span>
        </button>
      ) : (
        <PostMediaTile
          src={src}
          grid
          className="absolute inset-0 h-full w-full"
          onClick={() => onPress(cover.postId, cover.mediaIndex)}
        />
      )}
      {showCount ? (
        <span
          className="pointer-events-none absolute right-1.5 top-1.5 flex h-[22px] min-w-[22px] items-center justify-center rounded-full bg-black/55 px-1.5 text-[11px] font-bold text-white"
          aria-label={`${group.items.length} items`}
        >
          {group.items.length}
        </span>
      ) : null}
    </div>
  );
}
