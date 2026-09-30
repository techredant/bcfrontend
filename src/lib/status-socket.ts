"use client";

import { io, type Socket } from "socket.io-client";
import type { StatusViewRow } from "@/lib/status-user";

let socket: Socket | null = null;

export function getStatusSocket() {
  if (!socket) {
    socket = io(
      process.env.NEXT_PUBLIC_API_URL?.replace(/\/api$/, "") ||
        "https://castapi-production.up.railway.app",
      {
        path: "/socket.io",
        transports: ["websocket", "polling"],
        reconnection: true,
      },
    );
  }
  return socket;
}

export type StatusSocketHandlers = {
  onCreated?: (status: unknown) => void;
  onViewed?: (payload: {
    statusId: string;
    userId: string;
    views?: StatusViewRow[];
  }) => void;
  onDeleted?: (payload: { statusId: string }) => void;
};

export function bindStatusSocket(handlers: StatusSocketHandlers) {
  const s = getStatusSocket();
  if (handlers.onCreated) s.on("status:created", handlers.onCreated);
  if (handlers.onViewed) s.on("status:viewed", handlers.onViewed);
  if (handlers.onDeleted) s.on("status:deleted", handlers.onDeleted);
  return () => {
    if (handlers.onCreated) s.off("status:created", handlers.onCreated);
    if (handlers.onViewed) s.off("status:viewed", handlers.onViewed);
    if (handlers.onDeleted) s.off("status:deleted", handlers.onDeleted);
  };
}
