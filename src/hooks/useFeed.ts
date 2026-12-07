"use client";

import { useCallback, useEffect, useRef } from "react";
import { useAuth } from "@/providers/auth-provider";
import { apiGet } from "@/lib/api";
import {
  isPostVisibleToViewer,
  mergeFeedPreservingOwnModeration,
} from "@/lib/post-moderation";
import { feedLevelKey, useFeedStore } from "@/stores/feedStore";
import { useUserStore } from "@/stores/userStore";
import type { Post } from "@/types/post";

const PAGE_SIZE = 5;

export function useFeed() {
  const { getToken, userId } = useAuth();
  const userDetails = useUserStore((s) => s.userDetails);
  const viewerId = userDetails?.clerkId ?? userId ?? null;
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
        const params = new URLSearchParams({
          levelType: currentLevel.type,
          levelValue: currentLevel.value,
          page: String(pageNum),
          limit: String(PAGE_SIZE),
        });
        if (viewerId) params.set("viewerId", viewerId);

        const data = await apiGet<Post[]>(
          `/api/posts?${params.toString()}`,
          token,
        );
        const raw = Array.isArray(data) ? data : [];
        const deleted = useFeedStore.getState().deletedPostIds;
        const list = raw.filter(
          (p) => !p.groupId && !deleted[p._id] && isPostVisibleToViewer(p, viewerId),
        );

        if (replace || isFirst) {
          const existing = useFeedStore
            .getState()
            .posts.filter((p) => !deleted[p._id]);
          const merged = mergeFeedPreservingOwnModeration(
            list,
            existing,
            viewerId,
          );
          setPosts(merged);
          saveLevelCache(levelKey, merged);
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
      viewerId,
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
    if (lastFetchedLevelRef.current === levelKey) return;
    const hydrated = hydrateFromLevelCache(levelKey);
    if (!hydrated) setPosts([]);
    void fetchPage(1, true, { silent: hydrated });
  }, [
    currentLevel?.type,
    currentLevel?.value,
    levelKey,
    fetchPage,
    hydrateFromLevelCache,
    setPosts,
  ]);

  return {
    posts,
    loadingPosts,
    loadingMore,
    hasMorePosts,
    refreshFeed,
    loadMore,
  };
}
