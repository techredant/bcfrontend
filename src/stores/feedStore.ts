import { create } from "zustand";
import type { Post } from "@/types/post";

type FeedState = {
  posts: Post[];
  loadingPosts: boolean;
  loadingMore: boolean;
  hasMorePosts: boolean;
  page: number;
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
  resetFeed: () => void;
};

export const useFeedStore = create<FeedState>((set) => ({
  posts: [],
  loadingPosts: false,
  loadingMore: false,
  hasMorePosts: true,
  page: 1,
  setPosts: (posts) => set({ posts }),
  appendPosts: (incoming) =>
    set((s) => {
      const seen = new Set(s.posts.map((p) => p._id));
      const merged = [
        ...s.posts,
        ...incoming.filter((p) => p._id && !seen.has(p._id)),
      ];
      return { posts: merged };
    }),
  prependPost: (post) =>
    set((s) => ({
      posts: [post, ...s.posts.filter((p) => p._id !== post._id)],
    })),
  replacePost: (tempId, post) =>
    set((s) => ({
      posts: s.posts.map((p) => (p._id === tempId ? post : p)),
    })),
  updatePost: (updated) =>
    set((s) => ({
      posts: s.posts.map((p) => (p._id === updated._id ? updated : p)),
    })),
  removePost: (postId) =>
    set((s) => ({ posts: s.posts.filter((p) => p._id !== postId) })),
  setLoadingPosts: (loadingPosts) => set({ loadingPosts }),
  setLoadingMore: (loadingMore) => set({ loadingMore }),
  setHasMorePosts: (hasMorePosts) => set({ hasMorePosts }),
  setPage: (page) => set({ page }),
  resetFeed: () =>
    set({
      posts: [],
      page: 1,
      hasMorePosts: true,
      loadingPosts: false,
      loadingMore: false,
    }),
}));
