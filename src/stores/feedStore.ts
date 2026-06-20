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

export const useFeedStore = create<FeedState>((set, get) => ({
  posts: [],
  loadingPosts: false,
  loadingMore: false,
  hasMorePosts: true,
  page: 1,
  activeLevelKey: null,
  levelCache: {},
  setPosts: (posts) => set({ posts: normalizePosts(posts) }),
  appendPosts: (incoming) =>
    set((s) => {
      const seen = new Set(s.posts.map((p) => p._id));
      const merged = [
        ...s.posts,
        ...normalizePosts(incoming).filter((p) => p._id && !seen.has(p._id)),
      ];
      return { posts: merged };
    }),
  prependPost: (post) =>
    set((s) => ({
      posts: [
        normalizePost(post),
        ...s.posts.filter((p) => p._id !== post._id),
      ],
    })),
  replacePost: (tempId, post) =>
    set((s) => ({
      posts: s.posts.map((p) => (p._id === tempId ? normalizePost(post) : p)),
    })),
  updatePost: (updated) =>
    set((s) => ({
      posts: s.posts.map((p) => (p._id === updated._id ? normalizePost(updated) : p)),
    })),
  removePost: (postId) =>
    set((s) => ({ posts: s.posts.filter((p) => p._id !== postId) })),
  setLoadingPosts: (loadingPosts) => set({ loadingPosts }),
  setLoadingMore: (loadingMore) => set({ loadingMore }),
  setHasMorePosts: (hasMorePosts) => set({ hasMorePosts }),
  setPage: (page) => set({ page }),
  setActiveLevelKey: (activeLevelKey) => set({ activeLevelKey }),
  hydrateFromLevelCache: (key) => {
    const cached = get().levelCache[key];
    if (!cached?.length) return false;
    set({
      posts: cached,
      activeLevelKey: key,
      page: 2,
      hasMorePosts: true,
      loadingPosts: false,
    });
    return true;
  },
  saveLevelCache: (key, posts) =>
    set((s) => ({
      levelCache: { ...s.levelCache, [key]: posts },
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
    }),
}));
