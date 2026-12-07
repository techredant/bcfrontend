"use client";

import { Languages } from "lucide-react";
import { useEffect, useState } from "react";
import { MentionText } from "@/components/feed/mention-text";
import {
  translatePostText,
  viewerLanguageTag,
  type PostTranslation,
} from "@/lib/translate-post";
import { cn } from "@/lib/utils";
import type { PostMention } from "@/types/post";

export function usePostTranslation(text: string): PostTranslation | null {
  const [result, setResult] = useState<PostTranslation | null>(null);

  useEffect(() => {
    let cancelled = false;
    setResult(null);
    const target = viewerLanguageTag();
    void translatePostText(text, target).then((next) => {
      if (!cancelled) setResult(next);
    });
    return () => {
      cancelled = true;
    };
  }, [text]);

  return result;
}

export function PostTranslationBlock({
  original,
  sourceName,
  mentions,
  actionColor,
  overlay = false,
}: {
  original: string;
  sourceName: string;
  mentions?: PostMention[];
  actionColor: string;
  overlay?: boolean;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [original, sourceName]);

  const muted = overlay ? "text-white/65" : "text-muted-foreground";
  const body = overlay ? "text-white" : "text-foreground";

  return (
    <div className="mt-2">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          "inline-flex items-center gap-1.5 text-[13px] leading-none hover:opacity-80",
          muted,
        )}
      >
        <Languages className="h-3.5 w-3.5 shrink-0" aria-hidden />
        <span>Translated from {sourceName}</span>
      </button>
      {open ? (
        <div className="mt-2.5">
          <p
            className={cn(
              "text-[11px] font-semibold uppercase tracking-wide",
              muted,
            )}
          >
            Original {sourceName} text
          </p>
          <p className={cn("mt-1 whitespace-pre-wrap text-[15px] leading-snug", body)}>
            <MentionText
              text={original}
              mentions={mentions}
              mentionClassName={
                overlay
                  ? "font-bold text-sky-300 hover:underline"
                  : undefined
              }
            />
          </p>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="mt-1.5 text-sm font-semibold hover:opacity-80"
            style={{ color: actionColor }}
          >
            Show less
          </button>
        </div>
      ) : null}
    </div>
  );
}
