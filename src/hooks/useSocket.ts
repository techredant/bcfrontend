"use client";

import { useEffect, useRef } from "react";
import { io, type Socket } from "socket.io-client";
import { API_PUBLIC_URL } from "@/constants/api";
import { useUserStore } from "@/stores/userStore";
import { useFeedStore } from "@/stores/feedStore";
import { useNotificationStore } from "@/stores/notificationStore";
import type { Post } from "@/types/post";

/** Vercel deployments often don't support Socket.IO websockets — use polling only. */
function socketOptions() {
  const isVercel = API_PUBLIC_URL.includes("vercel.app");
  return {
    transports: isVercel
      ? ["polling"]
      : ["polling", "websocket"],
    reconnectionAttempts: isVercel ? 2 : 5,
    timeout: 10000,
  };
}

export function useSocket(clerkId?: string | null) {
  const socketRef = useRef<Socket | null>(null);
  const currentLevel = useUserStore((s) => s.currentLevel);
  const prependPost = useFeedStore((s) => s.prependPost);
  const updatePost = useFeedStore((s) => s.updatePost);
  const addNotification = useNotificationStore((s) => s.addNotification);

  useEffect(() => {
    if (!clerkId) return;

    const socket = io(API_PUBLIC_URL, socketOptions());
    socketRef.current = socket;

    socket.on("connect", () => {
      socket.emit("join", clerkId);
    });

    socket.on("connect_error", () => {
      // Feed still works via REST; avoid console spam from failed websocket
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [clerkId]);

  useEffect(() => {
    const socket = socketRef.current;
    if (!socket || !currentLevel) return;

    const room = `level-${currentLevel.type}-${currentLevel.value}`;

    const onConnect = () => {
      socket.emit("joinRoom", room);
    };

    if (socket.connected) onConnect();
    socket.on("connect", onConnect);

    const onNewPost = (post: Post) => {
      if (
        post.levelType === currentLevel.type &&
        post.levelValue === currentLevel.value
      ) {
        prependPost(post);
      }
    };

    const onPostUpdated = (post: Post) => {
      if (
        post.levelType === currentLevel.type &&
        post.levelValue === currentLevel.value
      ) {
        updatePost(post);
      }
    };

    socket.on("newPost", onNewPost);
    socket.on("postUpdated", onPostUpdated);
    socket.on("updatePost", onPostUpdated);

    return () => {
      socket.off("connect", onConnect);
      socket.emit("leaveRoom", room);
      socket.off("newPost", onNewPost);
      socket.off("postUpdated", onPostUpdated);
      socket.off("updatePost", onPostUpdated);
    };
  }, [currentLevel, prependPost, updatePost]);

  useEffect(() => {
    const socket = socketRef.current;
    if (!socket || !clerkId) return;

    const onNotify = (payload: {
      id?: string;
      type?: string;
      title?: string;
      body?: string;
    }) => {
      addNotification({
        id: payload.id ?? crypto.randomUUID(),
        type: payload.type ?? "general",
        title: payload.title ?? "Notification",
        body: payload.body,
        read: false,
        createdAt: new Date().toISOString(),
        data: payload as Record<string, unknown>,
      });
    };

    socket.on("newNotification", onNotify);
    return () => {
      socket.off("newNotification", onNotify);
    };
  }, [clerkId, addNotification]);

  return socketRef;
}
