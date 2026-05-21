"use client";

import { useEffect, useMemo, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isVideoMedia, resolveMediaUrls } from "@/lib/media-utils";
import { cn } from "@/lib/utils";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  media: string[];
  initialIndex?: number;
};

export function MediaViewerModal({
  open,
  onOpenChange,
  media,
  initialIndex = 0,
}: Props) {
  const resolved = useMemo(() => resolveMediaUrls(media), [media]);
  const [index, setIndex] = useState(initialIndex);

  useEffect(() => {
    if (open) setIndex(initialIndex);
  }, [open, initialIndex]);

  const current = resolved[index];
  const hasMultiple = resolved.length > 1;

  const goPrev = () => {
    setIndex((i) => (i <= 0 ? resolved.length - 1 : i - 1));
  };

  const goNext = () => {
    setIndex((i) => (i >= resolved.length - 1 ? 0 : i + 1));
  };

  if (!current) return null;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[70] bg-black/90 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <Dialog.Content className="fixed inset-0 z-[70] flex flex-col outline-none">
          <div className="flex items-center justify-between px-4 py-3">
            <Dialog.Title className="text-sm font-medium text-white/90">
              {hasMultiple ? `${index + 1} / ${resolved.length}` : "Media"}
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

            <div className="flex max-h-full max-w-full items-center justify-center">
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
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
