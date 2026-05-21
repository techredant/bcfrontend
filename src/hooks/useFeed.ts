"use client";

import { useCallback, useEffect } from "react";
import { useAuth } from "@clerk/nextjs";
import { apiGet } from "@/lib/api";
import { useFeedStore } from "@/stores/feedStore";
import { useUserStore } from "@/stores/userStore";
import type { Post } from "@/types/post";

const PAGE_SIZE = 15;

export function useFeed() {
  const { getToken } = useAuth();
  const currentLevel = useUserStore((s) => s.currentLevel);
  const {
    posts,
    loadingPosts,
    loadingMore,
    hasMorePosts,
    page,
    setPosts,
    appendPosts,
    setLoadingPosts,
    setLoadingMore,
    setHasMorePosts,
    setPage,
    resetFeed,
  } = useFeedStore();

  const fetchPage = useCallback(
    async (pageNum: number, replace = false) => {
      if (!currentLevel) return;
      const token = await getToken();
      const isFirst = pageNum === 1;
      if (isFirst) setLoadingPosts(true);
      else setLoadingMore(true);

      try {
        const data = await apiGet<Post[]>(
          `/api/posts?levelType=${currentLevel.type}&levelValue=${encodeURIComponent(currentLevel.value)}&page=${pageNum}&limit=${PAGE_SIZE}`,
          token,
        );
        const list = Array.isArray(data) ? data : [];
        if (replace) setPosts(list);
        else appendPosts(list);
        setHasMorePosts(list.length >= PAGE_SIZE);
        setPage(pageNum);
      } catch (err) {
        console.error("Feed fetch error:", err);
      } finally {
        setLoadingPosts(false);
        setLoadingMore(false);
      }
    },
    [
      currentLevel,
      getToken,
      setPosts,
      appendPosts,
      setLoadingPosts,
      setLoadingMore,
      setHasMorePosts,
      setPage,
    ],
  );

  const refreshFeed = useCallback(() => {
    resetFeed();
    return fetchPage(1, true);
  }, [resetFeed, fetchPage]);

  const loadMore = useCallback(() => {
    if (loadingMore || !hasMorePosts) return;
    return fetchPage(page + 1);
  }, [loadingMore, hasMorePosts, page, fetchPage]);

  useEffect(() => {
    if (currentLevel) {
      resetFeed();
      void fetchPage(1, true);
    }
  }, [currentLevel?.type, currentLevel?.value]);

  return {
    posts,
    loadingPosts,
    loadingMore,
    hasMorePosts,
    refreshFeed,
    loadMore,
  };
}
