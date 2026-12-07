"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/providers/auth-provider";
import { apiGet } from "@/lib/api";
import { MediaViewerModal } from "@/components/feed/media-viewer-modal";
import { CommentModal } from "@/components/feed/comment-modal";
import { MediaGalleryTile } from "@/components/media/media-gallery-tile";
import {
  countMediaItemsInGroups,
  groupMediaItemsByPost,
  mergeMediaPosts,
  sortMediaPostsNewestFirst,
  type MediaGalleryGroup,
} from "@/lib/media-gallery";
import type { MediaKind } from "@/lib/media-utils";
import { useFeedStore } from "@/stores/feedStore";
import { useUserStore } from "@/stores/userStore";
import type { Post } from "@/types/post";

const PAGE_SIZE = 5;

type MediaTab = "videos" | "audio" | "images";

const TABS: { key: MediaTab; label: string; kind: MediaKind }[] = [
  { key: "videos", label: "Videos", kind: "video" },
  { key: "audio", label: "Audio", kind: "audio" },
  { key: "images", label: "Images", kind: "image" },
];

export default function MediaPage() {
  const { getToken, userId } = useAuth();
  const userDetails = useUserStore((s) => s.userDetails);
  const viewerId = userDetails?.clerkId ?? userId ?? null;
  const currentLevel = useUserStore((s) => s.currentLevel);
  const feedPosts = useFeedStore((s) => s.posts);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<MediaTab>("videos");
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerMedia, setViewerMedia] = useState<string[]>([]);
  const [viewerIndex, setViewerIndex] = useState(0);
  const [viewerPostId, setViewerPostId] = useState<string | undefined>();
  const [commentPost, setCommentPost] = useState<Post | null>(null);

  const load = useCallback(async () => {
    const feedMedia = sortMediaPostsNewestFirst(
      useFeedStore.getState().posts.filter((p) => (p.media?.length ?? 0) > 0),
    );
    if (feedMedia.length > 0) {
      setPosts(feedMedia);
      setLoading(false);
    } else {
      setLoading(true);
    }

    try {
      const token = await getToken();
      const params = new URLSearchParams({
        page: "1",
        limit: String(PAGE_SIZE),
      });
      if (currentLevel?.type) params.set("levelType", currentLevel.type);
      if (currentLevel?.value) params.set("levelValue", currentLevel.value);
      if (viewerId) params.set("viewerId", viewerId);
      const data = await apiGet<Post[]>(
        `/api/posts/media?${params.toString()}`,
        token,
      );
      const list = (Array.isArray(data) ? data : []).filter((post) => !post.groupId);
      setPosts((prev) =>
        sortMediaPostsNewestFirst(mergeMediaPosts(list, feedMedia.length ? feedMedia : prev)),
      );
    } catch (err) {
      console.error(err);
      if (feedMedia.length === 0) setPosts([]);
    } finally {
      setLoading(false);
    }
  }, [getToken, currentLevel?.type, currentLevel?.value, viewerId]);

  useEffect(() => {
    void load();
  }, [load]);

  const feedMediaPosts = useMemo(
    () =>
      sortMediaPostsNewestFirst(
        feedPosts.filter((post) => (post.media?.length ?? 0) > 0),
      ),
    [feedPosts],
  );

  const allMediaPosts = useMemo(
    () => mergeMediaPosts(posts, feedMediaPosts),
    [posts, feedMediaPosts],
  );

  const tabGroups = useMemo(
    () => ({
      videos: groupMediaItemsByPost(allMediaPosts, "video"),
      audio: groupMediaItemsByPost(allMediaPosts, "audio"),
      images: groupMediaItemsByPost(allMediaPosts, "image"),
    }),
    [allMediaPosts],
  );

  const activeGroups: MediaGalleryGroup[] = tabGroups[activeTab];

  const postsWithMedia = useMemo(
    () => allMediaPosts.filter((p) => (p.media?.length ?? 0) > 0),
    [allMediaPosts],
  );

  const postById = useMemo(() => {
    const map = new Map<string, Post>();
    for (const post of postsWithMedia) {
      map.set(post._id, post);
    }
    return map;
  }, [postsWithMedia]);

  const openPostMedia = (postId: string, startIndex = 0) => {
    const post = postById.get(postId);
    const media = post?.media ?? [];
    if (media.length === 0) return;
    setViewerMedia(media);
    setViewerIndex(startIndex);
    setViewerPostId(postId);
    setViewerOpen(true);
  };

  const emptyLabel =
    activeTab === "videos"
      ? "No videos yet"
      : activeTab === "audio"
        ? "No audio yet"
        : "No images yet";

  const showInitialLoader = loading && allMediaPosts.length === 0;

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-border bg-background/80 backdrop-blur-md">
        <h1 className="px-4 py-3 text-center text-xl font-bold">Media</h1>
        <nav className="flex border-t border-border">
          {TABS.map((tab) => {
            const selected = activeTab === tab.key;
            const count = countMediaItemsInGroups(tabGroups[tab.key]);
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`flex flex-1 flex-col items-center gap-0.5 border-b-2 px-3 py-3 transition-colors ${
                  selected
                    ? "border-primary text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                <span
                  className={`text-sm ${selected ? "font-bold" : "font-medium"}`}
                >
                  {tab.label}
                </span>
                {count > 0 ? (
                  <span className="text-[11px] text-muted-foreground">
                    {count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>
      </header>

      {showInitialLoader ? (
        <p className="p-8 text-center text-muted-foreground">Loading media…</p>
      ) : activeGroups.length === 0 ? (
        <p className="p-8 text-center text-muted-foreground">{emptyLabel}</p>
      ) : (
        <div
          key={activeTab}
          className="grid grid-cols-3 gap-0.5 p-0.5 sm:grid-cols-4"
        >
          {activeGroups.map((group) => (
            <MediaGalleryTile
              key={group.groupId}
              group={group}
              onPress={openPostMedia}
            />
          ))}
        </div>
      )}

      <MediaViewerModal
        open={viewerOpen}
        onOpenChange={setViewerOpen}
        media={viewerMedia}
        initialIndex={viewerIndex}
        posts={postsWithMedia}
        initialPostId={viewerPostId}
        onComment={(post) => setCommentPost(post)}
      />

      {commentPost ? (
        <CommentModal
          post={commentPost}
          open={Boolean(commentPost)}
          onOpenChange={(open) => {
            if (!open) setCommentPost(null);
          }}
        />
      ) : null}
    </>
  );
}
