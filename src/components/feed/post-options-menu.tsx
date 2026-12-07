"use client";

import { useState } from "react";
import { useAuth } from "@/providers/auth-provider";
import { useUserStore } from "@/stores/userStore";
import {
  BarChart3,
  Bookmark,
  Flag,
  MoreHorizontal,
  Pencil,
  Pin,
  Share2,
  Slash,
  Trash2,
  VolumeX,
} from "lucide-react";
import { toast } from "sonner";
import * as Dialog from "@radix-ui/react-dialog";
import { apiDelete, apiGet, apiPost, apiPut } from "@/lib/api";
import { blockUser } from "@/lib/relationship-api";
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

const REPORT_REASONS = [
  "spam",
  "harassment",
  "hate",
  "violence",
  "misinformation",
  "nudity",
  "other",
];

type PostOptionsMenuProps = {
  post: Post;
  isOwner: boolean;
};

type Insights = {
  views?: number;
  likes?: number;
  commentsCount?: number;
  recastCount?: number;
  reciteCount?: number;
  saveCount?: number;
};

export function PostOptionsMenu({ post, isOwner }: PostOptionsMenuProps) {
  const { getToken, userId } = useAuth();
  const clerkId = useUserStore((s) => s.userDetails?.clerkId) ?? userId;
  const removePost = useFeedStore((s) => s.removePost);
  const updatePost = useFeedStore((s) => s.updatePost);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [insightsOpen, setInsightsOpen] = useState(false);
  const [caption, setCaption] = useState(post.caption || post.text || "");
  const [insights, setInsights] = useState<Insights | null>(null);
  const [saved, setSaved] = useState(Boolean(post.savedByMe));
  const pinned = Boolean(post.pinnedAt);
  const authorId = post.user?.clerkId ?? post.userId;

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
      await apiDelete(`/api/posts/${post._id}`, token);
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

  const toggleSave = async () => {
    const token = await getToken();
    try {
      if (saved) {
        await apiDelete(`/api/posts/${post._id}/save`, token);
        setSaved(false);
        toast.success("Removed from saved");
      } else {
        await apiPost(`/api/posts/${post._id}/save`, {}, token);
        setSaved(true);
        toast.success("Saved");
      }
    } catch (err) {
      console.error(err);
      toast.error("Could not update saved posts");
    }
  };

  const togglePin = async () => {
    const token = await getToken();
    try {
      const updated = pinned
        ? await apiDelete<Post>(`/api/posts/${post._id}/pin`, token)
        : await apiPost<Post>(`/api/posts/${post._id}/pin`, {}, token);
      updatePost(updated);
      toast.success(pinned ? "Unpinned" : "Pinned to profile");
    } catch (err) {
      console.error(err);
      toast.error("Could not update pin");
    }
  };

  const openInsights = async () => {
    try {
      const token = await getToken();
      const data = await apiGet<Insights>(`/api/posts/${post._id}/insights`, token);
      setInsights(data);
      setInsightsOpen(true);
    } catch (err) {
      console.error(err);
      toast.error("Could not load insights");
    }
  };

  const saveEdit = async () => {
    try {
      const token = await getToken();
      const updated = await apiPut<Post>(
        `/api/posts/${post._id}`,
        { caption: caption.trim() },
        token,
      );
      updatePost({ ...post, ...updated, caption: caption.trim() });
      setEditOpen(false);
      toast.success("Post updated");
    } catch (err) {
      console.error(err);
      toast.error("Could not edit post");
    }
  };

  const report = async (reason: string) => {
    try {
      const token = await getToken();
      await apiPost(`/api/posts/${post._id}/report`, { reason }, token);
      setReportOpen(false);
      toast.success("Report submitted");
    } catch (err) {
      console.error(err);
      toast.error("Could not submit report");
    }
  };

  const blockAuthor = async () => {
    if (!authorId) return;
    try {
      const token = await getToken();
      await blockUser(authorId, token);
      toast.success("User blocked");
    } catch (err) {
      console.error(err);
      toast.error("Could not block this account");
    }
  };

  const muteAuthor = async () => {
    if (!authorId) return;
    try {
      const token = await getToken();
      await apiPost(`/api/users/${authorId}/mute`, {}, token);
      toast.success("You'll see fewer posts from this account");
    } catch (err) {
      console.error(err);
      toast.error("Could not mute this account");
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
            <DropdownMenuItem onSelect={() => setEditOpen(true)}>
              <Pencil className="h-4 w-4" />
              Edit post
            </DropdownMenuItem>
          )}
          {isOwner && (
            <DropdownMenuItem onSelect={() => void togglePin()}>
              <Pin className="h-4 w-4" />
              {pinned ? "Unpin" : "Pin to profile"}
            </DropdownMenuItem>
          )}
          {isOwner && (
            <DropdownMenuItem onSelect={() => void openInsights()}>
              <BarChart3 className="h-4 w-4" />
              Insights
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onSelect={() => void toggleSave()}>
            <Bookmark className="h-4 w-4" />
            {saved ? "Unsave" : "Save"}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => void handleShare()}>
            <Share2 className="h-4 w-4" />
            Share
          </DropdownMenuItem>
          {!isOwner && (
            <DropdownMenuItem onSelect={() => setReportOpen(true)}>
              <Flag className="h-4 w-4" />
              Report
            </DropdownMenuItem>
          )}
          {!isOwner && (
            <DropdownMenuItem onSelect={() => void muteAuthor()}>
              <VolumeX className="h-4 w-4" />
              Mute
            </DropdownMenuItem>
          )}
          {!isOwner && (
            <DropdownMenuItem onSelect={() => void blockAuthor()} className="text-destructive">
              <Slash className="h-4 w-4" />
              Block
            </DropdownMenuItem>
          )}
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
              <Button variant="destructive" disabled={deleting} onClick={() => void handleDelete()}>
                {deleting ? "Deleting…" : "Delete"}
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <Dialog.Root open={editOpen} onOpenChange={setEditOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/50" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-[60] w-full max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border bg-card p-6 shadow-xl outline-none">
            <Dialog.Title className="text-lg font-bold">Edit post</Dialog.Title>
            <textarea
              value={caption}
              onChange={(event) => setCaption(event.target.value)}
              rows={4}
              className="mt-3 w-full resize-none rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none"
            />
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setEditOpen(false)}>
                Cancel
              </Button>
              <Button onClick={() => void saveEdit()}>Save</Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <Dialog.Root open={insightsOpen} onOpenChange={setInsightsOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/50" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-[60] w-full max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border bg-card p-6 shadow-xl outline-none">
            <Dialog.Title className="text-lg font-bold">Insights</Dialog.Title>
            <ul className="mt-3 space-y-1 text-sm">
              <li>Views: {insights?.views ?? 0}</li>
              <li>Likes: {insights?.likes ?? 0}</li>
              <li>Comments: {insights?.commentsCount ?? 0}</li>
              <li>Recasts: {insights?.recastCount ?? 0}</li>
              <li>Recites: {insights?.reciteCount ?? 0}</li>
              <li>Saves: {insights?.saveCount ?? 0}</li>
            </ul>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <Dialog.Root open={reportOpen} onOpenChange={setReportOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/50" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-[60] w-full max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border bg-card p-6 shadow-xl outline-none">
            <Dialog.Title className="text-lg font-bold">Report post</Dialog.Title>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {REPORT_REASONS.map((reason) => (
                <button
                  key={reason}
                  type="button"
                  onClick={() => void report(reason)}
                  className="rounded-xl border border-border px-3 py-2 text-left text-sm font-semibold capitalize"
                >
                  {reason}
                </button>
              ))}
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
