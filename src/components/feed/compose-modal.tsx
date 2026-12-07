"use client";

import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/providers/auth-provider";
import axios from "axios";
import { AtSign, ImagePlus, X } from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import { toast } from "sonner";
import { apiPost } from "@/lib/api";
import { accountDisplayName, accountImage } from "@/lib/account-display";
import {
  applyMentionSelection,
  extractMentionQuery,
  hasActiveMentionQuery,
  insertMention,
  mentionNetworkUsers,
  parseMentionsFromCaption,
} from "@/lib/mention-utils";
import { useUiStore } from "@/stores/uiStore";
import { useUserStore } from "@/stores/userStore";
import { useFeedStore } from "@/stores/feedStore";
import { publishGroupPost } from "@/lib/community-groups";
import { PostDestination } from "@/components/groups/post-destination";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { uploadMediaFile } from "@/lib/media-upload";
import { normalizePost } from "@/lib/normalize-post";
import { MentionPicker, type MentionListTab } from "@/components/feed/mention-picker";
import { MediaEditorDialog } from "@/components/media/media-editor-dialog";
import { useChatContacts } from "@/hooks/useChatContacts";
import { audienceLocationLabel } from "@/constants/political-theme";
import { MAX_POST_MEDIA } from "@/constants/post-media";
import type { Post } from "@/types/post";
import type { AppUser } from "@/types/user";

const MAX_CHARS = 500;

const GROUP_TOPICS: { id: NonNullable<Post["topic"]>; label: string }[] = [
  { id: "tech", label: "Tech Kenya" },
  { id: "community", label: "Nairobi Community" },
  { id: "developers", label: "Developers" },
  { id: "startups", label: "Startups" },
];

type ComposeMediaItem = {
  key: string;
  previewUrl: string;
  remoteUrl: string | null;
  uploading: boolean;
  checking: boolean;
  blocked: boolean;
  errorMessage?: string;
  isVideo: boolean;
};

function revokePreviewUrl(url: string) {
  if (url.startsWith("blob:")) {
    URL.revokeObjectURL(url);
  }
}

export function ComposeModal() {
  const open = useUiStore((s) => s.composeOpen);
  const setComposeOpen = useUiStore((s) => s.setComposeOpen);
  const consumeComposeSeed = useUiStore((s) => s.consumeComposeSeed);
  const currentLevel = useUserStore((s) => s.currentLevel);
  const userDetails = useUserStore((s) => s.userDetails);
  const prependPost = useFeedStore((s) => s.prependPost);
  const composeTarget = useUiStore((s) => s.composeTarget);
  const { getToken, userId: clerkUserId } = useAuth();
  const { following, followers, loading: contactsLoading } = useChatContacts();

  const [text, setText] = useState("");
  const [topic, setTopic] = useState<Post["topic"]>(null);
  const [mediaItems, setMediaItems] = useState<ComposeMediaItem[]>([]);
  const [posting, setPosting] = useState(false);
  const [showMentionPicker, setShowMentionPicker] = useState(false);
  const [mentionTab, setMentionTab] = useState<MentionListTab>("following");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [editorFile, setEditorFile] = useState<File | null>(null);
  const mediaItemsRef = useRef<ComposeMediaItem[]>([]);

  mediaItemsRef.current = mediaItems;

  const mentionQuery = extractMentionQuery(text);
  const mentionNetwork = mentionNetworkUsers(followers, following);
  const charCount = text.length;
  const charNearLimit = charCount > MAX_CHARS * 0.85;
  const charOverLimit = charCount > MAX_CHARS;
  const uploadingCount = mediaItems.filter((item) => item.uploading || item.checking).length;
  const blockedCount = mediaItems.filter((item) => item.blocked).length;
  const atMediaLimit = mediaItems.length >= MAX_POST_MEDIA;
  const canPost =
    (text.trim().length > 0 || mediaItems.some((item) => item.remoteUrl)) &&
    !charOverLimit &&
    !posting &&
    uploadingCount === 0 &&
    blockedCount === 0 &&
    mediaItems.every((item) => !item.remoteUrl || (!item.uploading && !item.checking && !item.blocked));

  const audienceLabel = currentLevel
    ? `Everyone · ${audienceLocationLabel(currentLevel.type, currentLevel.value)}`
    : "Everyone · Home";

  useEffect(() => {
    if (mentionQuery !== null) setShowMentionPicker(true);
  }, [mentionQuery]);

  useEffect(() => {
    if (!open) return;
    const seed = consumeComposeSeed();
    if (seed) setText(seed);
  }, [open, consumeComposeSeed]);

  useEffect(() => {
    return () => {
      for (const item of mediaItemsRef.current) {
        revokePreviewUrl(item.previewUrl);
      }
    };
  }, []);

  const clearMediaItems = () => {
    setMediaItems((prev) => {
      for (const item of prev) revokePreviewUrl(item.previewUrl);
      return [];
    });
  };

  const handleMentionSelect = (member: AppUser) => {
    setText((prev) =>
      applyMentionSelection(prev, member.nickName ?? "") ??
      insertMention(prev, member.nickName ?? ""),
    );
    setShowMentionPicker(true);
    textareaRef.current?.focus();
  };

  const handleUpload = async (file: File) => {
    const key =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random()}`;
    const previewUrl = URL.createObjectURL(file);
    const isVideo = file.type.startsWith("video/");

    setMediaItems((prev) => [
      ...prev,
      {
        key,
        previewUrl,
        remoteUrl: null,
        uploading: true,
        checking: false,
        blocked: false,
        isVideo,
      },
    ]);

    try {
      const token = await getToken();
      const url = await uploadMediaFile(file, { token });
      if (!url) {
        throw new Error("Upload returned no URL");
      }

      setMediaItems((prev) =>
        prev.map((item) =>
          item.key === key
            ? {
              ...item,
              remoteUrl: url,
              uploading: false,
              checking: false,
              blocked: false,
              errorMessage: undefined,
            }
            : item,
        ),
      );
    } catch (err) {
      setMediaItems((prev) => {
        const target = prev.find((item) => item.key === key);
        if (target) revokePreviewUrl(target.previewUrl);
        return prev.filter((item) => item.key !== key);
      });
      console.error(err);
      const label = file.name ? `"${file.name}"` : "Media";
      toast.error(
        err instanceof Error && err.message
          ? `${label}: ${err.message}`
          : `${label}: Could not upload. Check your connection and try again.`,
      );
    }
  };

  const uploadQueueRef = useRef(Promise.resolve());

  const queueUpload = (file: File) => {
    uploadQueueRef.current = uploadQueueRef.current
      .then(() => handleUpload(file))
      .catch(() => undefined);
  };

  const handleUploadFiles = (files: FileList | File[]) => {
    const list = Array.from(files);
    if (list.length === 0) return;

    const remaining = MAX_POST_MEDIA - mediaItems.length;
    if (remaining <= 0) {
      toast.error(`Maximum ${MAX_POST_MEDIA} media files per post.`);
      return;
    }

    const toAdd = list.slice(0, remaining);
    if (list.length > remaining) {
      toast.message(
        `Added ${remaining} file${remaining === 1 ? "" : "s"} — max ${MAX_POST_MEDIA} per post.`,
      );
    }

    const [first, ...rest] = toAdd;
    if (first) setEditorFile(first);
    for (const file of rest) queueUpload(file);
  };

  const removeMediaItem = (key: string) => {
    setMediaItems((prev) => {
      const target = prev.find((item) => item.key === key);
      if (target) revokePreviewUrl(target.previewUrl);
      return prev.filter((item) => item.key !== key);
    });
  };

  const handlePost = async () => {
    if (!canPost) return;
    if (!currentLevel) {
      toast.error("Select a feed level first (home, county, etc.)");
      return;
    }

    const userId = userDetails?.clerkId ?? clerkUserId;
    if (!userId) {
      toast.error("Sign in to post");
      return;
    }

    if (mediaItems.some((item) => item.blocked)) {
      toast.error(
        mediaItems.find((item) => item.blocked)?.errorMessage ||
        "Remove blocked media before posting.",
      );
      return;
    }

    const media = mediaItems
      .map((item) => item.remoteUrl)
      .filter((url): url is string => Boolean(url));

    if (mediaItems.length > 0 && media.length !== mediaItems.length) {
      toast.error("Media is still uploading. Please wait.");
      return;
    }

    setPosting(true);
    try {
      const token = await getToken();
      const mentions = parseMentionsFromCaption(text, mentionNetwork);
      const created = await apiPost<Post>(
        "/api/posts",
        {
          userId,
          caption: text.trim(),
          media,
          mentions,
          levelType: currentLevel.type,
          levelValue: currentLevel.value,
          type: "post",
          contentType: media.length > 0 ? "media" : "text",
          ...(composeTarget.type === "group"
            ? { groupId: composeTarget.id, ...(topic ? { topic } : {}) }
            : {}),
        },
        token,
      );
      const normalized = normalizePost({
        ...created,
        media:
          Array.isArray(created.media) && created.media.length > 0
            ? created.media
            : media,
      });
      if (normalized.groupId) {
        publishGroupPost(normalized);
      } else {
        prependPost(normalized);
      }
      setText("");
      setTopic(null);
      clearMediaItems();
      setShowMentionPicker(false);
      setComposeOpen(false);
      toast.success(normalized.groupId ? "Posted to the group" : "Posted");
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

  const resetOnClose = (nextOpen: boolean) => {
    if (nextOpen) return;
    setComposeOpen(false);
    setShowMentionPicker(false);
  };

  const displayName = accountDisplayName(userDetails, null);
  const avatarSrc = accountImage(userDetails, null, clerkUserId);

  return (
    <>
      <MediaEditorDialog
        file={editorFile}
        open={Boolean(editorFile)}
        onClose={() => setEditorFile(null)}
        onConfirm={(next) => {
          setEditorFile(null);
          queueUpload(next);
        }}
      />
      <Dialog.Root open={open} onOpenChange={resetOnClose}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 flex max-h-[90vh] w-full max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col rounded-2xl border border-border bg-card p-0 shadow-2xl outline-none">
            <div className="flex shrink-0 items-center justify-between border-b border-border px-4 py-3">
              <Dialog.Close asChild>
                <Button variant="ghost" size="icon" aria-label="Close">
                  <X className="h-5 w-5" />
                </Button>
              </Dialog.Close>
              <Dialog.Title className="text-lg font-bold">New post</Dialog.Title>
              <Button disabled={!canPost} onClick={handlePost}>
                {posting
                  ? "Posting…"
                  : uploadingCount > 0
                    ? mediaItems.some((i) => i.checking)
                      ? "Checking…"
                      : "Uploading…"
                    : "Post"}
              </Button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-4">
              <PostDestination />
              {composeTarget.type === "group" ? (
                <div className="mb-3 flex flex-wrap gap-2">
                  {GROUP_TOPICS.map((item) => {
                    const active = topic === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setTopic(active ? null : item.id)}
                        className={
                          active
                            ? "rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground"
                            : "rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground"
                        }
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              ) : null}
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 px-3 py-1.5 text-[11px] font-semibold text-primary">
                  {audienceLabel}
                </span>
                {charCount > 0 ? (
                  <span
                    className={
                      charOverLimit
                        ? "text-xs font-semibold text-destructive"
                        : charNearLimit
                          ? "text-xs font-semibold text-amber-500"
                          : "text-xs font-semibold text-muted-foreground"
                    }
                  >
                    {charCount}/{MAX_CHARS}
                  </span>
                ) : null}
              </div>

              <div className="flex gap-3">
                <Avatar className="h-11 w-11 shrink-0">
                  <AvatarImage src={avatarSrc} />
                  <AvatarFallback>{displayName[0]?.toUpperCase() ?? "U"}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <p className="mb-1 text-sm font-bold">{displayName}</p>
                  <textarea
                    ref={textareaRef}
                    value={text}
                    onChange={(e) => {
                      if (e.target.value.length <= MAX_CHARS + 20) {
                        setText(e.target.value);
                      }
                    }}
                    placeholder="What's happening?"
                    className="min-h-[100px] w-full resize-none bg-transparent text-[17px] leading-relaxed outline-none placeholder:text-muted-foreground"
                    rows={4}
                  />
                </div>
              </div>

              {showMentionPicker ? (
                <MentionPicker
                  className="mt-3"
                  followers={followers}
                  following={following}
                  followersCount={userDetails?.followersCount}
                  followingCount={userDetails?.followingCount}
                  selectedTab={mentionTab}
                  onTabChange={setMentionTab}
                  query={mentionQuery}
                  loading={contactsLoading}
                  onSelect={handleMentionSelect}
                />
              ) : null}

              {mediaItems.length > 0 ? (
                <div className="mt-3">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-xs font-semibold text-muted-foreground">
                      Attachments
                    </p>
                    <p className="text-xs font-medium text-muted-foreground">
                      {mediaItems.length}/{MAX_POST_MEDIA}
                    </p>
                  </div>
                  <div
                    className={
                      mediaItems.length === 1
                        ? "grid grid-cols-1 gap-2"
                        : "grid grid-cols-2 gap-2"
                    }
                  >
                    {mediaItems.map((item) => (
                      <div key={item.key} className="relative aspect-square overflow-hidden rounded-xl">
                        {item.isVideo ? (
                          <video
                            src={item.previewUrl}
                            muted
                            playsInline
                            preload="metadata"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={item.previewUrl}
                            alt="Upload preview"
                            className="h-full w-full object-cover"
                          />
                        )}
                        {item.uploading ? (
                          <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-[11px] font-semibold text-white">
                            Uploading…
                          </span>
                        ) : null}
                        {item.checking ? (
                          <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-[11px] font-semibold text-white">
                            Checking…
                          </span>
                        ) : null}
                        {item.blocked ? (
                          <span className="absolute inset-0 flex items-center justify-center bg-red-950/70 px-2 text-center text-[11px] font-semibold text-white">
                            Blocked
                          </span>
                        ) : null}
                        <button
                          type="button"
                          aria-label="Remove media"
                          onClick={() => removeMediaItem(item.key)}
                          className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/65 text-white"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                    {!atMediaLimit ? (
                      <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-border bg-muted/30 text-xs font-semibold text-primary transition-colors hover:bg-muted/50">
                        <ImagePlus className="h-5 w-5" />
                        Add
                        <input
                          type="file"
                          accept="image/*,video/*"
                          multiple
                          className="hidden"
                          onChange={(e) => {
                            const files = e.target.files;
                            if (files?.length) handleUploadFiles(files);
                            e.target.value = "";
                          }}
                        />
                      </label>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </div>

            <div className="shrink-0 border-t border-border px-4 py-2.5">
              <div className="grid grid-cols-2 gap-2">
                <label
                  className={`inline-flex items-center justify-center gap-2 rounded-xl bg-muted/50 py-2.5 text-sm font-semibold text-primary transition-colors ${atMediaLimit
                    ? "cursor-not-allowed opacity-50"
                    : "cursor-pointer hover:bg-muted"
                    }`}
                >
                  <ImagePlus className="h-5 w-5" />
                  {uploadingCount > 0
                    ? `Uploading (${uploadingCount})…`
                    : atMediaLimit
                      ? "Max media"
                      : "Gallery"}
                  <input
                    type="file"
                    accept="image/*,video/*"
                    multiple
                    className="hidden"
                    disabled={atMediaLimit}
                    onChange={(e) => {
                      const files = e.target.files;
                      if (files?.length) handleUploadFiles(files);
                      e.target.value = "";
                    }}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => {
                    const opening = !showMentionPicker;
                    setShowMentionPicker(opening);
                    if (opening && !hasActiveMentionQuery(text)) {
                      setText((prev) =>
                        prev.length === 0 || /\s$/.test(prev) ? `${prev}@` : `${prev} @`,
                      );
                    }
                    textareaRef.current?.focus();
                  }}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-muted/50 py-2.5 text-sm font-semibold text-primary transition-colors hover:bg-muted"
                >
                  <AtSign className="h-5 w-5" />
                  Mention
                </button>
              </div>
              {!atMediaLimit && mediaItems.length === 0 ? (
                <p className="mt-2 text-center text-[11px] text-muted-foreground">
                  Up to {MAX_POST_MEDIA} photos or videos
                </p>
              ) : null}
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
