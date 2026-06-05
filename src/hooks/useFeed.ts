"use client";

import { useCallback, useEffect, useRef } from "react";
import { useAuth } from "@/providers/auth-provider";
import { apiGet } from "@/lib/api";
import { feedLevelKey, useFeedStore } from "@/stores/feedStore";
import { useUserStore } from "@/stores/userStore";
import type { Post } from "@/types/post";

const PAGE_SIZE = 50;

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
    hydrateFromLevelCache,
    saveLevelCache,
  } = useFeedStore();

  const levelKey = currentLevel
    ? feedLevelKey(currentLevel.type, currentLevel.value)
    : null;
  const lastFetchedLevelRef = useRef<string | null>(null);

  const fetchPage = useCallback(
    async (
      pageNum: number,
      replace = false,
      options?: { silent?: boolean },
    ) => {
      if (!currentLevel || !levelKey) return;
      const token = await getToken();
      const isFirst = pageNum === 1;
      const silent = options?.silent === true;

      if (isFirst && !silent) setLoadingPosts(true);
      else if (!isFirst) setLoadingMore(true);

      try {
        const data = await apiGet<Post[]>(
          `/api/posts?levelType=${currentLevel.type}&levelValue=${encodeURIComponent(currentLevel.value)}&page=${pageNum}&limit=${PAGE_SIZE}`,
          token,
        );
        const list = Array.isArray(data) ? data : [];

        if (replace || isFirst) {
          setPosts(list);
          saveLevelCache(levelKey, list);
        } else {
          appendPosts(list);
          const merged = useFeedStore.getState().posts;
          saveLevelCache(levelKey, merged);
        }

        setHasMorePosts(list.length >= PAGE_SIZE);
        setPage(pageNum + 1);
        lastFetchedLevelRef.current = levelKey;
      } catch (err) {
        console.error("Feed fetch error:", err);
      } finally {
        setLoadingPosts(false);
        setLoadingMore(false);
      }
    },
    [
      currentLevel,
      levelKey,
      getToken,
      setPosts,
      appendPosts,
      setLoadingPosts,
      setLoadingMore,
      setHasMorePosts,
      setPage,
      saveLevelCache,
    ],
  );

  const refreshFeed = useCallback(() => {
    return fetchPage(1, true);
  }, [fetchPage]);

  const loadMore = useCallback(() => {
    if (loadingMore || !hasMorePosts) return;
    return fetchPage(page, false);
  }, [loadingMore, hasMorePosts, page, fetchPage]);

  useEffect(() => {
    if (!currentLevel || !levelKey) return;

    const state = useFeedStore.getState();
    const hydrated = hydrateFromLevelCache(levelKey);
    const sameLevelWithPosts =
      state.activeLevelKey === levelKey && state.posts.length > 0;

    if (hydrated || sameLevelWithPosts) {
      void fetchPage(1, true, { silent: true });
      return;
    }

    setPosts([]);
    void fetchPage(1, true);
  }, [currentLevel?.type, currentLevel?.value, levelKey, fetchPage, hydrateFromLevelCache, setPosts]);

  return {
    posts,
    loadingPosts,
    loadingMore,
    hasMorePosts,
    refreshFeed,
    loadMore,
  };
}
