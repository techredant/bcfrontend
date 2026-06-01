"use client";

import { useEffect, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Loader2, MessageSquareQuote, Repeat, X } from "lucide-react";
import Link from "next/link";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { PostMediaTile } from "@/components/feed/post-media-tile";
import { getOriginalStatement } from "@/components/feed/post-body";
import { PoliticalPalette } from "@/constants/political-theme";
import { resolveMediaUrl } from "@/lib/media-utils";
import { formatNickHandle } from "@/lib/utils";
import type { Post } from "@/types/post";

const MAX_CHARS = 280;

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  post: Post;
  loading?: boolean;
  onSubmit: (text: string) => Promise<boolean>;
};

export function ReciteModal({
  open,
  onOpenChange,
  post,
  loading = false,
  onSubmit,
}: Props) {
  const [quoteText, setQuoteText] = useState("");
  const [expanded, setExpanded] = useState(false);

  const mediaList =
    (post.reciteMedia as string[] | undefined) ?? post.media ?? [];
  const originalText = getOriginalStatement(post);
  const authorName =
    (post.reciteFirstName as string | undefined) ||
    (post.reciteCompanyName as string | undefined) ||
    post.user?.firstName ||
    post.user?.companyName ||
    "Original author";
  const authorHandle = formatNickHandle(
    (post.reciteNickName as string | undefined) ?? post.user?.nickName,
  );
  const authorImage =
    (post.reciteImage as string | undefined) ?? post.user?.image;
  const authorId =
    (post.reciteUserId as string | undefined) ?? post.user?.clerkId;

  useEffect(() => {
    if (!open) {
      setQuoteText("");
      setExpanded(false);
    }
  }, [open]);

  const disabled = quoteText.trim().length === 0 || loading;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 flex max-h-[90vh] w-full max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl outline-none">
          <div className="border-b border-border px-4 py-3">
            <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-muted-foreground/40" />
            <div className="flex items-center justify-between">
              <Dialog.Close asChild>
                <Button variant="ghost" size="icon" type="button">
                  <X className="h-5 w-5" />
                </Button>
              </Dialog.Close>
              <div className="text-center">
                <Dialog.Title className="text-lg font-bold">Recite</Dialog.Title>
                <Dialog.Description className="text-xs text-muted-foreground">
                  Share a statement with your audience
                </Dialog.Description>
              </div>
              <div className="w-10" />
            </div>
          </div>

          <div className="overflow-y-auto p-4">
            <div className="flex overflow-hidden rounded-2xl border border-border bg-muted/20">
              <div
                className="w-1 shrink-0"
                style={{ backgroundColor: PoliticalPalette.gold }}
              />
              <div className="min-w-0 flex-1 p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span
                    className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[9px] font-extrabold tracking-wide"
                    style={{
                      backgroundColor: "rgba(201,162,39,0.12)",
                      color: PoliticalPalette.navy,
                    }}
                  >
                    <MessageSquareQuote className="h-3.5 w-3.5" />
                    YOUR RECITE
                  </span>
                  <span
                    className={`text-[10px] font-semibold ${
                      MAX_CHARS - quoteText.length < 20
                        ? "text-red-500"
                        : "text-muted-foreground"
                    }`}
                  >
                    {quoteText.length}/{MAX_CHARS}
                  </span>
                </div>

                <textarea
                  value={quoteText}
                  onChange={(e) => setQuoteText(e.target.value)}
                  placeholder="Add context to this statement…"
                  maxLength={MAX_CHARS}
                  rows={4}
                  autoFocus
                  className="min-h-[88px] w-full resize-none rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/40"
                />

                <Button
                  type="button"
                  disabled={disabled}
                  className="mt-3 w-full gap-2"
                  onClick={async () => {
                    const ok = await onSubmit(quoteText.trim());
                    if (ok) onOpenChange(false);
                  }}
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <Repeat className="h-4 w-4" />
                      Publish recite
                    </>
                  )}
                </Button>
              </div>
            </div>

            <p className="mb-2 mt-4 text-[10px] font-extrabold tracking-wide text-muted-foreground">
              ORIGINAL STATEMENT
            </p>

            <div className="rounded-2xl border border-border bg-card p-3.5">
              <div className="mb-2 flex items-center gap-2.5">
                <Link href={authorId ? `/profile/${authorId}` : "#"}>
                  <Avatar className="h-10 w-10">
                    {authorImage ? (
                      <AvatarImage src={authorImage} alt={authorName} />
                    ) : null}
                    <AvatarFallback>{authorName[0]}</AvatarFallback>
                  </Avatar>
                </Link>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold">{authorName}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {authorHandle}
                  </p>
                </div>
              </div>

              {originalText ? (
                <>
                  <p
                    className={`whitespace-pre-wrap text-sm leading-relaxed ${
                      !expanded ? "line-clamp-5" : ""
                    }`}
                  >
                    {originalText}
                  </p>
                  {originalText.length > 120 ? (
                    <button
                      type="button"
                      onClick={() => setExpanded((v) => !v)}
                      className="mt-2 text-xs font-bold"
                      style={{ color: PoliticalPalette.navy }}
                    >
                      {expanded ? "Show less" : "Read full statement"}
                    </button>
                  ) : null}
                </>
              ) : null}

              {mediaList.length > 0 ? (
                <div
                  className={`mt-3 grid gap-0.5 ${
                    mediaList.length > 1 ? "grid-cols-2" : "grid-cols-1"
                  }`}
                >
                  {mediaList.slice(0, 4).map((url, i) => {
                    const src = resolveMediaUrl(url) ?? url;
                    return (
                      <PostMediaTile
                        key={`${url}-${i}`}
                        src={src}
                        grid
                        className="aspect-square w-full"
                        onClick={() => {}}
                      />
                    );
                  })}
                </div>
              ) : null}
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
