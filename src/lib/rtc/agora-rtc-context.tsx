"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { Socket } from "socket.io-client";
import { io } from "socket.io-client";
import { AgoraRtcClient } from "./rtc-call";
import { fetchAgoraAppId } from "./agora-api";
import { bindCallSignaling } from "./agora-signaling";
import type { CallRingPayload } from "./types";

type ContextValue = {
  client: AgoraRtcClient | null;
  appId: string | null;
  socket: Socket | null;
  ready: boolean;
};

const AgoraRtcContext = createContext<ContextValue>({
  client: null,
  appId: null,
  socket: null,
  ready: false,
});

export function useAgoraRtc() {
  return useContext(AgoraRtcContext);
}

export function useStreamVideoClient() {
  return useAgoraRtc().client;
}

const SessionContext = createContext<import("./rtc-call").RtcCall | null>(null);

export function RtcSessionProvider({
  call,
  children,
}: {
  call: import("./rtc-call").RtcCall | null;
  children: React.ReactNode;
}) {
  return <SessionContext.Provider value={call}>{children}</SessionContext.Provider>;
}

export function useRtcSession() {
  return useContext(SessionContext);
}

export function useCall() {
  return useRtcSession();
}

export function useRtcState() {
  const call = useRtcSession();
  const [, tick] = useState(0);
  useEffect(() => {
    if (!call) return;
    const unsub = call.on("stateChanged", () => tick((n) => n + 1));
    return () => {
      unsub();
    };
  }, [call]);
  return {
    callingState: (call?.state.callingState ?? "left") as import("./index").CallingState,
    remoteParticipants: call?.state.remoteParticipants ?? [],
    localParticipant: call?.state.localParticipant,
    backstage: call?.state.backstage ?? true,
    speakingUids: call?.state.speakingUids ?? [],
  };
}

export function useCallStateHooks() {
  const call = useRtcSession();
  const state = useRtcState();
  return {
    useCallCallingState: () => state.callingState,
    useLocalParticipant: () => state.localParticipant,
    useRemoteParticipants: () => state.remoteParticipants,
    useHasPermissions: () => true,
    useMicrophoneState: () => ({
      microphone: {
        enable: () => call?.microphone.enable(),
        disable: () => call?.microphone.disable(),
        toggle: async () => {
          if (!call) return;
          if (call.microphone.state.status === "enabled") {
            await call.microphone.disable();
          } else {
            await call.microphone.enable();
          }
        },
      },
      optimisticIsMute: call?.microphone.state.status !== "enabled",
    }),
    useCameraState: () => ({
      camera: {
        enable: () => call?.camera.enable(),
        disable: () => call?.camera.disable(),
        toggle: async () => {
          if (!call) return;
          if (call.camera.state.status === "enabled") {
            await call.camera.disable();
          } else {
            await call.camera.enable();
          }
        },
      },
      isEnabled: call?.camera.state.status === "enabled",
    }),
    useIsCallLive: () =>
      Boolean(
        call &&
          !call.state.backstage &&
          call.state.callingState === "joined",
      ),
    useCallEndedAt: () => call?.state.endedAt ?? null,
  };
}

export function AgoraRtcProvider({
  userId,
  children,
  onRing,
}: {
  userId: string | undefined;
  children: React.ReactNode;
  onRing?: (payload: CallRingPayload) => void;
}) {
  const [client, setClient] = useState<AgoraRtcClient | null>(null);
  const [appId, setAppId] = useState<string | null>(process.env.NEXT_PUBLIC_AGORA_APP_ID || null);
  const [ready, setReady] = useState(false);
  const [socket, setSocket] = useState<Socket | null>(null);
  const onRingRef = useRef(onRing);
  onRingRef.current = onRing;

  useEffect(() => {
    if (!userId) {
      setClient(null);
      setReady(false);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const id = process.env.NEXT_PUBLIC_AGORA_APP_ID || (await fetchAgoraAppId());
        if (cancelled) return;
        setAppId(id);
        setClient(new AgoraRtcClient(userId));
        setReady(true);
      } catch (e) {
        console.error(e);
      }
    })();
    return () => {
      cancelled = true;
      setClient(null);
      setReady(false);
    };
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    const base = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:3000";
    const sock = io(base, { transports: ["polling", "websocket"] });
    setSocket(sock);
    const join = () => sock.emit("join", userId);
    sock.on("connect", join);
    if (sock.connected) join();
    const unbind = bindCallSignaling(sock, {
      onRing: (p) => {
        if (p.callerId !== userId) onRingRef.current?.(p);
      },
    });
    return () => {
      unbind();
      sock.disconnect();
    };
  }, [userId]);

  const value = useMemo(
    () => ({ client, appId, socket, ready }),
    [client, appId, socket, ready],
  );

  return <AgoraRtcContext.Provider value={value}>{children}</AgoraRtcContext.Provider>;
}
