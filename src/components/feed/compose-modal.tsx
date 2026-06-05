"use client";

import { useState } from "react";
import Image from "next/image";
import { useAuth } from "@/providers/auth-provider";
import axios from "axios";
import { X, ImagePlus } from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import { toast } from "sonner";
import { apiPost } from "@/lib/api";
import { useUiStore } from "@/stores/uiStore";
import { useUserStore } from "@/stores/userStore";
import { useFeedStore } from "@/stores/feedStore";
import { Button } from "@/components/ui/button";
import { uploadMediaFile } from "@/lib/media-upload";
import type { Post } from "@/types/post";

export function ComposeModal() {
  const open = useUiStore((s) => s.composeOpen);
  const setComposeOpen = useUiStore((s) => s.setComposeOpen);
  const currentLevel = useUserStore((s) => s.currentLevel);
  const userDetails = useUserStore((s) => s.userDetails);
  const prependPost = useFeedStore((s) => s.prependPost);
  const { getToken, userId: clerkUserId } = useAuth();
  const [text, setText] = useState("");
  const [media, setMedia] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [posting, setPosting] = useState(false);

  const handleUpload = async (file: File) => {
    setUploading(true);
    try {
      const url = await uploadMediaFile(file);
      if (url) {
        setMedia((m) => [...m, url]);
      } else {
        toast.error("Could not upload media. Check your connection and try again.");
      }
    } catch (err) {
      console.error(err);
      toast.error("Could not upload media. Check your connection and try again.");
    } finally {
      setUploading(false);
    }
  };

  const handlePost = async () => {
    if (!text.trim() && media.length === 0) return;
    if (!currentLevel) {
      toast.error("Select a feed level first (home, county, etc.)");
      return;
    }

    const userId = userDetails?.clerkId ?? clerkUserId;
    if (!userId) {
      toast.error("Sign in to post");
      return;
    }

    setPosting(true);
    try {
      const token = await getToken();
      const created = await apiPost<Post>(
        "/api/posts",
        {
          userId,
          caption: text.trim(),
          media,
          levelType: currentLevel.type,
          levelValue: currentLevel.value,
          type: "post",
        },
        token,
      );
      prependPost(created);
      setText("");
      setMedia([]);
      setComposeOpen(false);
      toast.success("Posted to feed");
    } catch (err) {
      const message = axios.isAxiosError(err)
        ? (err.response?.data as { message?: string })?.message ||
          "Could not post"
        : "Could not post";
      toast.error(message);
      console.error(err);
    } finally {
      setPosting(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={setComposeOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-full max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border bg-card p-0 shadow-2xl outline-none">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label="Close">
                <X className="h-5 w-5" />
              </Button>
            </Dialog.Close>
            <Dialog.Title className="text-lg font-bold">Post to feed</Dialog.Title>
            <Button
              disabled={posting || (!text.trim() && media.length === 0)}
              onClick={handlePost}
            >
              {posting ? "Posting…" : "Post"}
            </Button>
          </div>
          <div className="p-4">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="What's happening in your community?"
              className="min-h-[120px] w-full resize-none bg-transparent text-lg outline-none placeholder:text-muted-foreground"
              rows={4}
            />
            {media.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {media.map((url) => (
                  <Image
                    key={url}
                    src={url}
                    alt="Upload preview"
                    width={96}
                    height={96}
                    unoptimized
                    className="h-24 w-24 rounded-lg object-cover"
                  />
                ))}
              </div>
            )}
            <label className="mt-4 inline-flex cursor-pointer items-center gap-2 text-primary">
              <ImagePlus className="h-5 w-5" />
              <span className="text-sm font-medium">
                {uploading ? "Uploading…" : "Add media"}
              </span>
              <input
                type="file"
                accept="image/*,video/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleUpload(f);
                }}
              />
            </label>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
