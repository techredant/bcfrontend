"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { apiGet } from "@/lib/api";
import { MediaViewerModal } from "@/components/feed/media-viewer-modal";
import { CommentModal } from "@/components/feed/comment-modal";
import { PostMediaTile } from "@/components/feed/post-media-tile";
import { resolveMediaUrl } from "@/lib/media-utils";
import { useUserStore } from "@/stores/userStore";
import type { Post } from "@/types/post";

const PAGE_SIZE = 50;
const MAX_AUTO_PAGES = 20;

export default function MediaPage() {
  const { getToken } = useAuth();
  const currentLevel = useUserStore((s) => s.currentLevel);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerMedia, setViewerMedia] = useState<string[]>([]);
  const [viewerIndex, setViewerIndex] = useState(0);
  const [viewerPostId, setViewerPostId] = useState<string | undefined>();
  const [commentPost, setCommentPost] = useState<Post | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getToken();
      const allPosts: Post[] = [];
      let page = 1;
      let keepLoading = true;

      while (keepLoading && page <= MAX_AUTO_PAGES) {
        const params = new URLSearchParams({
          page: String(page),
          limit: String(PAGE_SIZE),
        });
        if (currentLevel?.type) params.set("levelType", currentLevel.type);
        if (currentLevel?.value) params.set("levelValue", currentLevel.value);
        const data = await apiGet<Post[]>(
          `/api/posts/media?${params.toString()}`,
          token,
        );
        const list = Array.isArray(data) ? data : [];
        allPosts.push(...list);
        keepLoading = list.length >= PAGE_SIZE;
        page += 1;
      }

      setPosts(allPosts);
    } catch (err) {
      console.error(err);
      setPosts([]);
    } finally {
      setLoading(false);
    }
  }, [getToken, currentLevel?.type, currentLevel?.value]);

  useEffect(() => {
    void load();
  }, [load]);

  const postsWithMedia = posts.filter((p) => (p.media?.length ?? 0) > 0);

  const openPostMedia = (post: Post, startIndex = 0) => {
    const media = post.media ?? [];
    if (media.length === 0) return;
    setViewerMedia(media);
    setViewerIndex(startIndex);
    setViewerPostId(post._id);
    setViewerOpen(true);
  };

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-border bg-background/80 backdrop-blur-md">
        <h1 className="px-4 py-3 text-xl font-bold">Media</h1>
        <p className="px-4 pb-3 text-sm text-muted-foreground">
          Photos and videos from your feed level — grouped by post
        </p>
      </header>
      {loading ? (
        <p className="p-8 text-center text-muted-foreground">Loading media…</p>
      ) : postsWithMedia.length === 0 ? (
        <p className="p-8 text-center text-muted-foreground">
          No media posts in this level yet.
        </p>
      ) : (
        <div className="grid grid-cols-3 gap-0.5 p-0.5 sm:grid-cols-4">
          {postsWithMedia.map((post) => {
            const first = post.media?.[0];
            if (!first) return null;
            const src = resolveMediaUrl(first) ?? first;
            const count = post.media?.length ?? 0;

            return (
              <div
                key={post._id}
                className="relative aspect-square overflow-hidden rounded-[10px] bg-muted"
              >
                <PostMediaTile
                  src={src}
                  grid
                  className="absolute inset-0 h-full w-full"
                  onClick={() => openPostMedia(post, 0)}
                />
                {count > 1 && (
                  <span
                    className="pointer-events-none absolute right-1.5 top-1.5 rounded-[10px] bg-black/60 px-1.5 py-0.5 text-[9px] font-semibold text-white"
                    aria-label={`${count} items`}
                  >
                    {count}
                  </span>
                )}
              </div>
            );
          })}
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
