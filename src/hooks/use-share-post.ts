"use client";

import { useCallback } from "react";
import { useAuth } from "@/providers/auth-provider";
import { toast } from "sonner";
import { api, apiPost } from "@/lib/api";
import { buildOptimisticSharePost, isTempPostId } from "@/lib/build-share-post";
import { publishGroupPost } from "@/lib/community-groups";
import { useFeedStore } from "@/stores/feedStore";
import { useUserStore } from "@/stores/userStore";
import type { Post } from "@/types/post";

async function discardIfShareWasDeleted(
  tempId: string,
  created: Post,
  clerkId: string,
  token: string | null,
  removePost: (id: string) => void,
): Promise<boolean> {
  const store = useFeedStore.getState();
  if (
    !store.deletedPostIds[tempId] &&
    !store.deletedPostIds[created._id] &&
    store.posts.some((p) => p._id === tempId)
  ) {
    return false;
  }
  if (created._id) removePost(created._id);
  try {
    await api.delete(`/api/posts/${created._id}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      data: { userId: clerkId },
    });
  } catch {
    /* already removed locally */
  }
  return true;
}

function bumpSourceEngagement(
  source: Post,
  field: "recastCount" | "quoteCount" | "reciteCount",
): Post {
  const current =
    field === "recastCount"
      ? typeof source.recastCount === "number"
        ? source.recastCount
        : 0
      : field === "quoteCount"
        ? typeof source.quoteCount === "number"
          ? source.quoteCount
          : 0
        : typeof source.reciteCount === "number"
          ? source.reciteCount
          : 0;

  return {
    ...source,
    [field]: current + 1,
    ...(field === "reciteCount" ? { quoteCount: (source.quoteCount ?? 0) + 1 } : {}),
  };
}

export function useSharePost() {
  const { getToken, userId } = useAuth();
  const userDetails = useUserStore((s) => s.userDetails);
  const clerkId = userDetails?.clerkId ?? userId;
  const prependPost = useFeedStore((s) => s.prependPost);
  const replacePost = useFeedStore((s) => s.replacePost);
  const removePost = useFeedStore((s) => s.removePost);
  const updatePost = useFeedStore((s) => s.updatePost);

  const incrementRecasts = useCallback(
    async (postId: string, token: string | null) => {
      if (isTempPostId(postId)) return null;
      try {
        return await apiPost<Post>(`/api/posts/${postId}/recastCount`, {}, token);
      } catch (err) {
        console.error(err);
        return null;
      }
    },
    [],
  );

  const incrementRecite = useCallback(
    async (postId: string, token: string | null) => {
      if (isTempPostId(postId)) return null;
      try {
        return await apiPost<Post>(`/api/posts/${postId}/reciteCount`, {}, token);
      } catch (err) {
        console.error(err);
        return null;
      }
    },
    [],
  );

  const incrementViews = useCallback(
    async (postId: string, token: string | null) => {
      if (isTempPostId(postId)) return;
      try {
        await apiPost(`/api/posts/${postId}/view`, {}, token);
      } catch (err) {
        console.error(err);
      }
    },
    [],
  );

  const handleRecite = useCallback(
    async (sourcePost: Post, text: string): Promise<boolean> => {
      if (!clerkId || !userDetails) {
        toast.error("Sign in to recite");
        return false;
      }

      const trimmed = text.trim();
      if (!trimmed) return false;

      const tempId = `temp-recite-${Date.now()}`;
      const optimistic = buildOptimisticSharePost({
        type: "recite",
        tempId,
        userDetails,
        sourcePost,
        quote: trimmed,
      });

      const inGroup = Boolean(sourcePost.groupId);
      if (!inGroup) prependPost(optimistic);

      const payload = {
        userId: clerkId,
        reciteUserId: sourcePost.user?.clerkId ?? sourcePost.userId,
        reciteImage: sourcePost.user?.image,
        reciteFirstName: sourcePost.user?.firstName ?? sourcePost.user?.companyName,
        reciteLastName: sourcePost.user?.lastName,
        reciteNickName: sourcePost.user?.nickName ?? "Anonymous",
        caption: sourcePost.caption,
        reciteMedia: sourcePost.media,
        levelType: sourcePost.levelType,
        levelValue: sourcePost.levelValue,
        quote: trimmed,
        originalPostId: sourcePost._id,
        type: "recite",
      };

      try {
        const token = await getToken();
        const created = await apiPost<Post>("/api/posts", payload, token);
        if (inGroup || created.groupId) {
          publishGroupPost(created.groupId ? created : { ...created, groupId: sourcePost.groupId });
          toast.success("Recited in the group");
          return true;
        }
        if (
          await discardIfShareWasDeleted(
            tempId,
            created,
            clerkId,
            token,
            removePost,
          )
        ) {
          return true;
        }
        replacePost(tempId, created);
        updatePost(bumpSourceEngagement(sourcePost, "reciteCount"));
        await incrementViews(sourcePost._id, token);
        const refreshed = await incrementRecite(sourcePost._id, token);
        if (refreshed) updatePost(refreshed);
        toast.success("Recite published");
        return true;
      } catch (err) {
        console.error(err);
        if (!inGroup) removePost(tempId);
        toast.error("Could not publish recite");
        return false;
      }
    },
    [
      clerkId,
      userDetails,
      prependPost,
      replacePost,
      removePost,
      updatePost,
      getToken,
      incrementViews,
      incrementRecite,
    ],
  );

  const handleRecast = useCallback(
    async (sourcePost: Post, text = ""): Promise<boolean> => {
      if (!clerkId || !userDetails) {
        toast.error("Sign in to recast");
        return false;
      }

      const rootId =
        (sourcePost.type === "recast" || sourcePost.type === "recite") &&
        sourcePost.originalPostId
          ? String(sourcePost.originalPostId)
          : sourcePost._id;

      const alreadyRecasted = useFeedStore
        .getState()
        .posts.some(
          (p) =>
            p.type === "recast" &&
            p.userId === clerkId &&
            String(p.originalPostId || "") === String(rootId),
        );

      if (alreadyRecasted) {
        toast.error("You already recasted this post");
        return false;
      }

      const tempId = `temp-recast-${Date.now()}`;
      const optimistic = buildOptimisticSharePost({
        type: "recast",
        tempId,
        userDetails,
        sourcePost,
        quote: text || null,
      });

      const inGroup = Boolean(sourcePost.groupId);
      if (!inGroup) prependPost(optimistic);

      const payload = {
        userId: clerkId,
        originalPostId: rootId,
        caption: sourcePost.caption || "",
        quote: text || null,
        levelType: sourcePost.levelType,
        levelValue: sourcePost.levelValue,
        type: "recast",
        reciteUserId: sourcePost.user?.clerkId ?? "",
        reciteFirstName: sourcePost.user?.firstName ?? sourcePost.user?.companyName,
        reciteLastName: sourcePost.user?.lastName ?? "",
        reciteNickName: sourcePost.user?.nickName ?? "",
        reciteImage: sourcePost.user?.image ?? "",
      };

      try {
        const token = await getToken();
        const created = await apiPost<Post>("/api/posts", payload, token);
        if (inGroup || created.groupId) {
          publishGroupPost(created.groupId ? created : { ...created, groupId: sourcePost.groupId });
          toast.success("Recasted in the group");
          return true;
        }
        if (
          await discardIfShareWasDeleted(
            tempId,
            created,
            clerkId,
            token,
            removePost,
          )
        ) {
          return true;
        }
        replacePost(tempId, created);
        updatePost(bumpSourceEngagement(sourcePost, "recastCount"));
        await incrementRecasts(rootId, token);
        await incrementViews(sourcePost._id, token);
        toast.success("Recasted to your feed");
        return true;
      } catch (err) {
        console.error(err);
        if (!inGroup) removePost(tempId);
        const axiosMessage =
          typeof err === "object" &&
          err !== null &&
          "response" in err &&
          typeof (err as { response?: { data?: { message?: string } } }).response
            ?.data?.message === "string"
            ? (err as { response: { data: { message: string } } }).response.data
                .message
            : err instanceof Error
              ? err.message
              : "";
        toast.error(
          /already recast/i.test(axiosMessage)
            ? "You already recasted this post"
            : "Could not recast",
        );
        return false;
      }
    },
    [
      clerkId,
      userDetails,
      prependPost,
      replacePost,
      removePost,
      updatePost,
      getToken,
      incrementRecasts,
      incrementViews,
    ],
  );

  return {
    clerkId,
    handleRecite,
    handleRecast,
    incrementViews,
  };
}
