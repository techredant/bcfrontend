import { create } from "zustand";
import type { Post } from "@/types/post";
import { normalizePost, normalizePosts } from "@/lib/normalize-post";

export function feedLevelKey(levelType: string, levelValue: string) {
  return `${levelType}::${levelValue}`;
}

type FeedState = {
  posts: Post[];
  loadingPosts: boolean;
  loadingMore: boolean;
  hasMorePosts: boolean;
  page: number;
  activeLevelKey: string | null;
  levelCache: Record<string, Post[]>;
  deletedPostIds: Record<string, true>;
  setPosts: (posts: Post[]) => void;
  appendPosts: (posts: Post[]) => void;
  prependPost: (post: Post) => void;
  replacePost: (tempId: string, post: Post) => void;
  updatePost: (post: Post) => void;
  removePost: (postId: string) => void;
  setLoadingPosts: (v: boolean) => void;
  setLoadingMore: (v: boolean) => void;
  setHasMorePosts: (v: boolean) => void;
  setPage: (page: number) => void;
  setActiveLevelKey: (key: string | null) => void;
  hydrateFromLevelCache: (key: string) => boolean;
  saveLevelCache: (key: string, posts: Post[]) => void;
  resetFeed: () => void;
};

function stripDeleted(posts: Post[], deleted: Record<string, true>) {
  return posts.filter((p) => p._id && !deleted[p._id] && !p.groupId);
}

function dropFromLevelCache(
  cache: Record<string, Post[]>,
  postId: string,
): Record<string, Post[]> {
  const next: Record<string, Post[]> = {};
  for (const [key, list] of Object.entries(cache)) {
    next[key] = list.filter((p) => p._id !== postId);
  }
  return next;
}

export const useFeedStore = create<FeedState>((set, get) => ({
  posts: [],
  loadingPosts: false,
  loadingMore: false,
  hasMorePosts: true,
  page: 1,
  activeLevelKey: null,
  levelCache: {},
  deletedPostIds: {},
  setPosts: (posts) => {
    const deleted = get().deletedPostIds;
    set({ posts: stripDeleted(normalizePosts(posts), deleted) });
  },
  appendPosts: (incoming) =>
    set((s) => {
      const seen = new Set(s.posts.map((p) => p._id));
      const merged = [
        ...s.posts,
        ...stripDeleted(normalizePosts(incoming), s.deletedPostIds).filter(
          (p) => p._id && !seen.has(p._id),
        ),
      ];
      return { posts: merged };
    }),
  prependPost: (post) => {
    if (!post?._id || post.groupId || get().deletedPostIds[post._id]) return;
    set((s) => ({
      posts: [
        normalizePost(post),
        ...s.posts.filter((p) => p._id !== post._id),
      ],
    }));
  },
  replacePost: (tempId, post) => {
    if (post?.groupId) {
      set((s) => ({
        posts: s.posts.filter((p) => p._id !== tempId),
      }));
      return;
    }
    if (post?._id && get().deletedPostIds[post._id]) {
      set((s) => ({
        posts: s.posts.filter((p) => p._id !== tempId && p._id !== post._id),
      }));
      return;
    }
    set((s) => ({
      posts: s.posts.map((p) => (p._id === tempId ? normalizePost(post) : p)),
    }));
  },
  updatePost: (updated) => {
    if (!updated?._id || get().deletedPostIds[updated._id]) return;
    set((s) => ({
      posts: s.posts.map((p) =>
        p._id === updated._id ? normalizePost(updated) : p,
      ),
    }));
  },
  removePost: (postId) =>
    set((s) => ({
      deletedPostIds: postId ? { ...s.deletedPostIds, [postId]: true } : s.deletedPostIds,
      posts: s.posts.filter((p) => p._id !== postId),
      levelCache: dropFromLevelCache(s.levelCache, postId),
    })),
  setLoadingPosts: (loadingPosts) => set({ loadingPosts }),
  setLoadingMore: (loadingMore) => set({ loadingMore }),
  setHasMorePosts: (hasMorePosts) => set({ hasMorePosts }),
  setPage: (page) => set({ page }),
  setActiveLevelKey: (activeLevelKey) => set({ activeLevelKey }),
  hydrateFromLevelCache: (key) => {
    const cached = get().levelCache[key];
    if (!cached?.length) return false;
    const deleted = get().deletedPostIds;
    set({
      posts: stripDeleted(cached, deleted),
      activeLevelKey: key,
      page: 2,
      hasMorePosts: true,
      loadingPosts: false,
    });
    return true;
  },
  saveLevelCache: (key, posts) =>
    set((s) => ({
      levelCache: {
        ...s.levelCache,
        [key]: stripDeleted(posts, s.deletedPostIds),
      },
      activeLevelKey: key,
    })),
  resetFeed: () =>
    set({
      posts: [],
      page: 1,
      hasMorePosts: true,
      loadingPosts: false,
      loadingMore: false,
      activeLevelKey: null,
      deletedPostIds: {},
    }),
}));
