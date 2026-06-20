"use client";

import { useEffect, useState } from "react";
import { Play } from "lucide-react";
import {
  feedDisplayUrl,
  isVideoMedia,
  resolveMediaUrl,
  viewerMediaUrl,
} from "@/lib/media-utils";
import { cn } from "@/lib/utils";

type Props = {
  src: string;
  className?: string;
  rounded?: boolean;
  /** Square grid cells (e.g. Media page) */
  grid?: boolean;
  onClick: () => void;
};

export function PostMediaTile({
  src,
  className,
  rounded,
  grid = false,
  onClick,
}: Props) {
  const resolved = resolveMediaUrl(src) ?? src;
  const isVideo = isVideoMedia(resolved);
  const preferred = feedDisplayUrl(src, isVideo);
  const [displaySrc, setDisplaySrc] = useState(preferred);
  const [useVideoElement, setUseVideoElement] = useState(isVideo);

  useEffect(() => {
    setDisplaySrc(feedDisplayUrl(src, isVideo));
    setUseVideoElement(isVideo);
  }, [src, isVideo]);

  const handleImageError = () => {
    const full = viewerMediaUrl(src);
    if (displaySrc !== full) {
      setDisplaySrc(full);
      return;
    }
    if (isVideo) setUseVideoElement(true);
  };

  const mediaClass = grid
    ? "h-full w-full object-cover"
    : "max-h-[420px] w-full object-cover";

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "relative block w-full cursor-zoom-in overflow-hidden bg-muted/40 text-left",
        rounded && "rounded-xl",
        className,
      )}
      aria-label={isVideo ? "View video" : "View image"}
    >
      {isVideo && useVideoElement ? (
        <>
          <video
            src={resolved}
            muted
            playsInline
            loop
            autoPlay
            preload="metadata"
            className={mediaClass}
          />
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/20">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-black/50">
              <Play className="h-6 w-6 fill-white text-white" />
            </span>
          </span>
        </>
      ) : (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={displaySrc}
            alt=""
            onError={handleImageError}
            className={cn(
              mediaClass,
              "transition-opacity hover:opacity-95",
            )}
          />
          {isVideo ? (
            <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/20">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-black/50">
                <Play className="h-6 w-6 fill-white text-white" />
              </span>
            </span>
          ) : null}
        </>
      )}
    </button>
  );
}
