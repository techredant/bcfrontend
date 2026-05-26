"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isVideoMedia, resolveMediaUrls } from "@/lib/media-utils";
import { cn } from "@/lib/utils";
import type { Post } from "@/types/post";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  media: string[];
  initialIndex?: number;
  posts?: Post[];
  initialPostId?: string;
};

export function MediaViewerModal({
  open,
  onOpenChange,
  media,
  initialIndex = 0,
  posts,
  initialPostId,
}: Props) {
  const postsWithMedia = useMemo(
    () => (posts ?? []).filter((post) => (post.media?.length ?? 0) > 0),
    [posts],
  );
  const [postIndex, setPostIndex] = useState(0);
  const [index, setIndex] = useState(initialIndex);
  const [verticalDirection, setVerticalDirection] = useState<"up" | "down" | null>(
    null,
  );
  const touchStartY = useRef<number | null>(null);
  const wheelLockedRef = useRef(false);

  const activePost = postsWithMedia[postIndex];
  const activeMedia = activePost?.media ?? media;
  const resolved = useMemo(() => resolveMediaUrls(activeMedia), [activeMedia]);

  useEffect(() => {
    if (!open) return;

    const nextPostIndex = initialPostId
      ? postsWithMedia.findIndex((post) => post._id === initialPostId)
      : -1;
    setPostIndex(nextPostIndex >= 0 ? nextPostIndex : 0);
    setIndex(initialIndex);
    setVerticalDirection(null);
  }, [open, initialIndex, initialPostId, postsWithMedia]);

  const current = resolved[index];
  const hasMultiple = resolved.length > 1;
  const canNavigatePosts = postsWithMedia.length > 1;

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

  if (!current) return null;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[70] bg-black/90 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <Dialog.Content
          className="fixed inset-0 z-[70] flex flex-col outline-none"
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

            <div
              key={`${activePost?._id ?? "single"}-${index}`}
              className={cn(
                "flex max-h-full max-w-full items-center justify-center transition-all duration-300 ease-out",
                verticalDirection === "up" && "animate-in slide-in-from-bottom-8 fade-in-0",
                verticalDirection === "down" && "animate-in slide-in-from-top-8 fade-in-0",
              )}
            >
              {isVideoMedia(current) ? (
                <video
                  key={current}
                  src={current}
                  controls
                  autoPlay
                  className="max-h-[calc(100vh-8rem)] max-w-full rounded-lg"
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={current}
                  src={current}
                  alt=""
                  className="max-h-[calc(100vh-8rem)] max-w-full object-contain"
                />
              )}
            </div>

            {hasMultiple && (
              <button
                type="button"
                onClick={goNext}
                className="absolute right-2 z-10 rounded-full bg-black/50 p-2 text-white hover:bg-black/70"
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
  );
}
