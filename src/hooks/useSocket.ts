"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { io, type Socket } from "socket.io-client";
import { API_PUBLIC_URL } from "@/constants/api";
import { getFeedRoomsForViewer } from "@/lib/feed-rooms";
import {
  handleNotificationDataRedirect,
  mapSocketPayloadToNotification,
} from "@/lib/notification-routing";
import { showBrowserNotification } from "@/lib/browser-notifications";
import { dispatchIncomingCall } from "@/lib/incoming-call-dispatch";
import { useUserStore } from "@/stores/userStore";
import { useFeedStore } from "@/stores/feedStore";
import { useNotificationStore } from "@/stores/notificationStore";
import { bindPresenceSocket } from "@/lib/presence-socket";
import { removeMemberFromCache, upsertMemberInCache } from "@/lib/members-bundle";
import {
  isPostVisibleToViewer,
} from "@/lib/post-moderation";
import type { Post } from "@/types/post";
import type { AppUser } from "@/types/user";

export const MEMBER_UPSERT_EVENT = "member:upsert";
export const MEMBER_LEFT_EVENT = "member:left";

function socketOptions() {
  const isVercel = API_PUBLIC_URL.includes("vercel.app");
  return {
    transports: isVercel
      ? ["polling"]
      : (["polling", "websocket"] as ("polling" | "websocket")[]),
    reconnectionAttempts: isVercel ? 2 : 5,
    timeout: 10000,
  };
}

export function useSocket(clerkId?: string | null) {
  const socketRef = useRef<Socket | null>(null);
  const currentLevel = useUserStore((s) => s.currentLevel);
  const accountType = useUserStore((s) => s.userDetails?.accountType);
  const country = useUserStore((s) => s.userDetails?.country);
  const prependPost = useFeedStore((s) => s.prependPost);
  const updatePost = useFeedStore((s) => s.updatePost);
  const removePost = useFeedStore((s) => s.removePost);
  const mergeNotification = useNotificationStore((s) => s.mergeNotification);
  const setUnreadCount = useNotificationStore((s) => s.setUnreadCount);
  const router = useRouter();

  useEffect(() => {
    if (!clerkId) return;

    const socket = io(API_PUBLIC_URL, socketOptions());
    socketRef.current = socket;

    const unbindPresence = bindPresenceSocket(socket, clerkId);

    return () => {
      unbindPresence();
      socket.disconnect();
      socketRef.current = null;
    };
  }, [clerkId]);

  useEffect(() => {
    const socket = socketRef.current;
    if (!socket || !currentLevel) return;

    const rooms = getFeedRoomsForViewer(
      currentLevel.type,
      currentLevel.value,
      { accountType, country },
    );

    const joinAll = () => {
      if (rooms.length === 0 && !clerkId) return;
      const personal = clerkId ? [String(clerkId)] : [];
      const all = [...new Set([...rooms, ...personal])];
      if (all.length === 0) return;
      socket.emit("joinRooms", all);
      if (all.length === 1) {
        socket.emit("joinRoom", all[0]);
      }
    };

    if (socket.connected) joinAll();
    socket.on("connect", joinAll);

    const onNewPost = (post: Post) => {
      if (post.groupId) return;
      if (!isPostVisibleToViewer(post, clerkId)) return;
      prependPost(post);
    };

    const onPostUpdated = (post: Post) => {
      if (!isPostVisibleToViewer(post, clerkId)) {
        // Other users: hide when blocked. Owner keeps blocked with banner.
        const authorId = String(post.userId || post.user?.clerkId || "");
        if (!(clerkId && authorId === String(clerkId))) {
          removePost(post._id);
          return;
        }
      }
      updatePost(post);
    };

    const onPostModeration = (payload: {
      postId?: string;
      moderation?: Post["moderation"];
    }) => {
      const postId = String(payload?.postId || "");
      if (!postId) return;
      const existing = useFeedStore.getState().posts.find((p) => p._id === postId);
      if (!existing) return;
      const next = {
        ...existing,
        moderation: payload.moderation ?? existing.moderation,
      };
      if (!isPostVisibleToViewer(next, clerkId)) {
        const authorId = String(next.userId || next.user?.clerkId || "");
        if (!(clerkId && authorId === String(clerkId))) {
          removePost(postId);
          return;
        }
      }
      updatePost(next);
    };

    const onDeletePost = (payload: unknown) => {
      const obj =
        payload && typeof payload === "object"
          ? (payload as {
              _id?: string;
              postId?: string;
              reason?: string;
              type?: string;
              originalPostId?: string;
            })
          : null;
      const id =
        typeof payload === "string"
          ? payload
          : String(obj?.postId || obj?._id || "");
      if (!id || id === "null") return;
      const reason = String(obj?.reason || "");
      const existing = useFeedStore.getState().posts.find((p) => p._id === id);
      if (reason === "blocked" && existing && clerkId) {
        const authorId = String(existing.userId || existing.user?.clerkId || "");
        if (authorId === String(clerkId)) {
          updatePost({
            ...existing,
            moderation: {
              ...(typeof existing.moderation === "object" && existing.moderation
                ? existing.moderation
                : {}),
              status: "blocked",
            },
          });
          return;
        }
      }
      const originalPostId = String(
        obj?.originalPostId || existing?.originalPostId || "",
      );
      const shareType = String(obj?.type || existing?.type || "");
      const deletedOwnRecast = Boolean(
        clerkId &&
          shareType === "recast" &&
          existing &&
          (existing.userId === clerkId || existing.user?.clerkId === clerkId),
      );
      removePost(id);
      if (originalPostId && originalPostId !== id) {
        const original = useFeedStore
          .getState()
          .posts.find((p) => p._id === originalPostId);
        if (original) {
          updatePost({
            ...original,
            recastCount:
              shareType === "recast"
                ? Math.max(0, (original.recastCount ?? 0) - 1)
                : original.recastCount,
            quoteCount:
              shareType === "recite"
                ? Math.max(0, (original.quoteCount ?? 0) - 1)
                : original.quoteCount,
            userHasRecasted: deletedOwnRecast ? false : original.userHasRecasted,
            canRecast: deletedOwnRecast ? true : original.canRecast,
          });
        }
      }
    };

    socket.on("newPost", onNewPost);
    socket.on("postUpdated", onPostUpdated);
    socket.on("updatePost", onPostUpdated);
    socket.on("post:moderation", onPostModeration);
    socket.on("deletePost", onDeletePost);

    return () => {
      socket.off("connect", joinAll);
      for (const room of rooms) {
        socket.emit("leaveRoom", room);
      }
      if (clerkId) socket.emit("leaveRoom", String(clerkId));
      socket.off("newPost", onNewPost);
      socket.off("postUpdated", onPostUpdated);
      socket.off("updatePost", onPostUpdated);
      socket.off("post:moderation", onPostModeration);
      socket.off("deletePost", onDeletePost);
    };
  }, [currentLevel, clerkId, accountType, country, prependPost, updatePost, removePost]);

  useEffect(() => {
    const socket = socketRef.current;
    if (!socket || !clerkId) return;

    const onNotify = (payload: {
      _id?: string;
      id?: string;
      type?: string;
      title?: string;
      body?: string;
      read?: boolean;
      createdAt?: string;
      data?: Record<string, unknown>;
      unreadCount?: number;
    }) => {
      const incoming = mapSocketPayloadToNotification(payload);
      mergeNotification(incoming);

      if (typeof payload.unreadCount === "number") {
        setUnreadCount(payload.unreadCount);
      } else if (!incoming.read) {
        setUnreadCount(useNotificationStore.getState().unreadCount + 1);
      }

      const title = incoming.title || "Notification";
      const body = incoming.body;
      const data = incoming.data;

      if (incoming.type === "incoming_call" && data?.callId) {
        dispatchIncomingCall({
          callId: String(data.callId),
          callerName: incoming.actor?.name || title || "Incoming call",
          callerImage: incoming.actor?.image,
          callMode: data.callMode === "audio" ? "audio" : "video",
        });
      }

      showBrowserNotification(title, {
        body,
        tag: incoming._id || incoming.type,
        onClick: () => {
          if (incoming.type === "incoming_call" && data?.callId) {
            dispatchIncomingCall({
              callId: String(data.callId),
              callerName: incoming.actor?.name || title || "Incoming call",
              callerImage: incoming.actor?.image,
              callMode: data.callMode === "audio" ? "audio" : "video",
            });
            window.focus();
            return;
          }
          if (data) {
            handleNotificationDataRedirect(router, {
              ...data,
              type: incoming.type ?? data.type,
            });
          }
        },
      });
    };

    socket.on("newNotification", onNotify);
    return () => {
      socket.off("newNotification", onNotify);
    };
  }, [clerkId, mergeNotification, setUnreadCount, router]);

  useEffect(() => {
    const socket = socketRef.current;
    if (!socket || !clerkId) return;

    const onMember = (payload: AppUser) => {
      if (!payload?.clerkId) return;
      upsertMemberInCache(clerkId, payload);
      window.dispatchEvent(
        new CustomEvent(MEMBER_UPSERT_EVENT, { detail: payload }),
      );
    };

    const onMemberLeft = (payload: { clerkId?: string }) => {
      const leftId = payload?.clerkId;
      if (!leftId) return;
      removeMemberFromCache(clerkId, leftId);
      window.dispatchEvent(
        new CustomEvent(MEMBER_LEFT_EVENT, { detail: { clerkId: leftId } }),
      );
    };

    socket.on("member:joined", onMember);
    socket.on("member:updated", onMember);
    socket.on("member:left", onMemberLeft);
    return () => {
      socket.off("member:joined", onMember);
      socket.off("member:updated", onMember);
      socket.off("member:left", onMemberLeft);
    };
  }, [clerkId]);

  return socketRef;
}
