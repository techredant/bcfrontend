import type { Socket } from "socket.io-client";
import type { CallRingPayload, CallRequestPayload } from "./types";

export function bindCallSignaling(
  socket: Socket,
  handlers: {
    onRing?: (payload: CallRingPayload) => void;
    onAccepted?: (payload: { channelName: string; userId: string }) => void;
    onDeclined?: (payload: { channelName: string; userId: string }) => void;
    onEnded?: (payload: { channelName: string }) => void;
    onRequest?: (payload: CallRequestPayload) => void;
    onRequestAccepted?: (payload: CallRequestPayload) => void;
    onRequestDeclined?: (payload: { requestId: string }) => void;
    onRequestCancelled?: (payload: { requestId: string }) => void;
  },
) {
  socket.on("call:ring", (p: CallRingPayload) => handlers.onRing?.(p));
  socket.on("call:accepted", (p) => handlers.onAccepted?.(p));
  socket.on("call:declined", (p) => handlers.onDeclined?.(p));
  socket.on("call:ended", (p) => handlers.onEnded?.(p));
  socket.on("call:request", (p: CallRequestPayload) => handlers.onRequest?.(p));
  socket.on("call:request-accepted", (p: CallRequestPayload) =>
    handlers.onRequestAccepted?.(p),
  );
  socket.on("call:request-declined", (p) => handlers.onRequestDeclined?.(p));
  socket.on("call:request-cancelled", (p) => handlers.onRequestCancelled?.(p));
  return () => {
    socket.off("call:ring");
    socket.off("call:accepted");
    socket.off("call:declined");
    socket.off("call:ended");
    socket.off("call:request");
    socket.off("call:request-accepted");
    socket.off("call:request-declined");
    socket.off("call:request-cancelled");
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
