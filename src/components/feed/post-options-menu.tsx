"use client";

import { useState } from "react";
import { useAuth } from "@/providers/auth-provider";
import { useUserStore } from "@/stores/userStore";
import {
  Bookmark,
  Flag,
  MoreHorizontal,
  Pencil,
  Share2,
  Slash,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import * as Dialog from "@radix-ui/react-dialog";
import { api } from "@/lib/api";
import { useFeedStore } from "@/stores/feedStore";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Post } from "@/types/post";

type PostOptionsMenuProps = {
  post: Post;
  isOwner: boolean;
};

export function PostOptionsMenu({ post, isOwner }: PostOptionsMenuProps) {
  const { getToken, userId } = useAuth();
  const clerkId = useUserStore((s) => s.userDetails?.clerkId) ?? userId;
  const removePost = useFeedStore((s) => s.removePost);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleShare = async () => {
    const url =
      typeof window !== "undefined"
        ? `${window.location.origin}/home?post=${post._id}`
        : "";
    try {
      if (navigator.share) {
        await navigator.share({ title: "Broadcast", url });
      } else {
        await navigator.clipboard.writeText(url);
        toast.success("Link copied");
      }
    } catch {
      /* user cancelled */
    }
  };

  const handleDelete = async () => {
    if (!clerkId) return;
    setDeleting(true);
    try {
      const token = await getToken();
      await api.delete(`/api/posts/${post._id}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        data: { userId: clerkId },
      });
      removePost(post._id);
      setDeleteOpen(false);
      toast.success("Post deleted");
    } catch (err) {
      console.error(err);
      toast.error("Could not delete post");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0 rounded-full opacity-70 hover:opacity-100"
            aria-label="Post options"
          >
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuLabel>Post options</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {isOwner && (
            <DropdownMenuItem
              onSelect={() => toast.message("Edit post — open from profile soon")}
            >
              <Pencil className="h-4 w-4" />
              Edit post
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onSelect={() => toast.message("Saved")}>
            <Bookmark className="h-4 w-4" />
            Save
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => void handleShare()}>
            <Share2 className="h-4 w-4" />
            Share
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() => toast.message("Report submitted")}
            className="text-amber-700 focus:text-amber-700 dark:text-amber-400"
          >
            <Flag className="h-4 w-4" />
            Report
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() => toast.message("User blocked")}
            className="text-destructive focus:text-destructive"
          >
            <Slash className="h-4 w-4" />
            Block
          </DropdownMenuItem>
          {isOwner && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={() => setDeleteOpen(true)}
                className="text-destructive focus:text-destructive"
              >
                <Trash2 className="h-4 w-4" />
                Delete
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog.Root open={deleteOpen} onOpenChange={setDeleteOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/50" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-[60] w-full max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border bg-card p-6 shadow-xl outline-none">
            <Dialog.Title className="text-lg font-bold">Delete post?</Dialog.Title>
            <Dialog.Description className="mt-2 text-sm text-muted-foreground">
              This cannot be undone.
            </Dialog.Description>
            <div className="mt-6 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setDeleteOpen(false)}>
                Cancel
              </Button>
              <Button
                variant="destructive"
                disabled={deleting}
                onClick={() => void handleDelete()}
              >
                {deleting ? "Deleting…" : "Delete"}
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
