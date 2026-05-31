import type { Socket } from "socket.io-client";
import type { CallRingPayload } from "./types";

export function bindCallSignaling(
  socket: Socket,
  handlers: {
    onRing?: (payload: CallRingPayload) => void;
    onAccepted?: (payload: { channelName: string; userId: string }) => void;
    onDeclined?: (payload: { channelName: string; userId: string }) => void;
    onEnded?: (payload: { channelName: string }) => void;
  },
) {
  socket.on("call:ring", (p: CallRingPayload) => handlers.onRing?.(p));
  socket.on("call:accepted", (p) => handlers.onAccepted?.(p));
  socket.on("call:declined", (p) => handlers.onDeclined?.(p));
  socket.on("call:ended", (p) => handlers.onEnded?.(p));
  return () => {
    socket.off("call:ring");
    socket.off("call:accepted");
    socket.off("call:declined");
    socket.off("call:ended");
  };
}

export function bindLiveSignaling(socket: Socket, handlers: Record<string, (p: unknown) => void>) {
  Object.entries(handlers).forEach(([event, fn]) => socket.on(event, fn));
  return () => Object.keys(handlers).forEach((event) => socket.off(event));
}

export function joinLiveSocketRoom(socket: Socket, callId: string) {
  socket.emit("joinLiveRoom", callId);
}

export function leaveLiveSocketRoom(socket: Socket, callId: string) {
  socket.emit("leaveLiveRoom", callId);
}
