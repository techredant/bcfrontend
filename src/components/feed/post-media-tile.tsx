"use client";

import { useEffect, useState } from "react";
import { Play } from "lucide-react";
import { isVideoMedia, resolveMediaUrl, viewerMediaUrl } from "@/lib/media-utils";
import { videoAutoplayPreference } from "@/lib/preferences";
import { cn } from "@/lib/utils";

type Props = {
  src: string;
  className?: string;
  rounded?: boolean;
  /** @deprecated use parent aspect + fit="cover" */
  grid?: boolean;
  /** Feed tiles: cover (crop). Viewer: contain (full frame). */
  fit?: "cover" | "contain";
  onClick?: () => void;
};

export function PostMediaTile({
  src,
  className,
  rounded,
  fit = "cover",
  onClick,
}: Props) {
  const fullSrc = viewerMediaUrl(src);
  const isVideo = isVideoMedia(resolveMediaUrl(src) ?? src);
  const [displaySrc, setDisplaySrc] = useState(fullSrc);
  const [failed, setFailed] = useState(false);
  const isCover = fit === "cover";
  const autoplay = videoAutoplayPreference() !== "off";

  useEffect(() => {
    setDisplaySrc(viewerMediaUrl(src));
    setFailed(false);
  }, [src]);

  const handleImageError = () => {
    setFailed(true);
  };

  const mediaClass = isCover
    ? "absolute inset-0 h-full w-full object-cover"
    : "mx-auto max-h-[420px] w-full max-w-full object-contain";

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "relative w-full cursor-zoom-in overflow-hidden text-left",
        isCover ? "block h-full" : "flex min-h-[180px] items-center justify-center bg-muted/40",
        rounded && "rounded-xl",
        className,
      )}
      aria-label={isVideo ? "View video" : "View image"}
    >
      {isVideo ? (
        <>
          <video
            src={fullSrc}
            muted
            playsInline
            loop
            autoPlay={autoplay}
            preload="metadata"
            className={mediaClass}
          />
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/20">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-black/50">
              <Play className="h-6 w-6 fill-white text-white" />
            </span>
          </span>
        </>
      ) : failed ? (
        <span className="flex min-h-[inherit] w-full items-center justify-center px-3 py-8 text-center text-xs text-muted-foreground">
          Image unavailable
        </span>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={displaySrc}
          alt=""
          onError={handleImageError}
          className={cn(mediaClass, "transition-opacity hover:opacity-95")}
        />
      )}
    </button>
  );
}
