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
import type { Post } from "@/types/post";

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
  const prependPost = useFeedStore((s) => s.prependPost);
  const updatePost = useFeedStore((s) => s.updatePost);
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
    );

    const joinAll = () => {
      if (rooms.length === 0) return;
      socket.emit("joinRooms", rooms);
      if (rooms.length === 1) {
        socket.emit("joinRoom", rooms[0]);
      }
    };

    if (socket.connected) joinAll();
    socket.on("connect", joinAll);

    const onNewPost = (post: Post) => {
      prependPost(post);
    };

    const onPostUpdated = (post: Post) => {
      updatePost(post);
    };

    socket.on("newPost", onNewPost);
    socket.on("postUpdated", onPostUpdated);
    socket.on("updatePost", onPostUpdated);

    return () => {
      socket.off("connect", joinAll);
      for (const room of rooms) {
        socket.emit("leaveRoom", room);
      }
      socket.off("newPost", onNewPost);
      socket.off("postUpdated", onPostUpdated);
      socket.off("updatePost", onPostUpdated);
    };
  }, [currentLevel, prependPost, updatePost]);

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
          if (data) handleNotificationDataRedirect(router, data);
        },
      });
    };

    socket.on("newNotification", onNotify);
    return () => {
      socket.off("newNotification", onNotify);
    };
  }, [clerkId, mergeNotification, setUnreadCount, router]);

  return socketRef;
}
