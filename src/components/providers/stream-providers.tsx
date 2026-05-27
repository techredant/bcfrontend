"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { useTheme } from "next-themes";
import { Chat } from "stream-chat-react";
import { StreamChat } from "stream-chat";
import type { CallRingEvent } from "@stream-io/video-client";
import {
  StreamVideo,
  StreamVideoClient,
} from "@stream-io/video-react-sdk";
import { STREAM_API_KEY } from "@/constants/api";
import { callModeFromRingEvent } from "@/lib/call-mode";
import { getLiveProfileFields } from "@/lib/account-display";
import {
  buildStreamDisplayName,
  fetchStreamToken,
  upsertStreamUser,
} from "@/lib/stream";
import { useUserStore } from "@/stores/userStore";
import { ChatMemberProfilesProvider } from "@/providers/chat-member-profiles-provider";
import { ActiveLiveHostsProvider } from "@/providers/active-live-hosts-provider";
import { ProfileSyncEffect } from "@/components/providers/profile-sync-effect";

type StreamProvidersProps = {
  children: React.ReactNode;
};

type StreamStatus = {
  chatReady: boolean;
  videoReady: boolean;
  connecting: boolean;
  error: string | null;
};

const StreamStatusContext = createContext<StreamStatus>({
  chatReady: false,
  videoReady: false,
  connecting: false,
  error: null,
});

export function useStreamStatus() {
  return useContext(StreamStatusContext);
}

export function StreamProviders({ children }: StreamProvidersProps) {
  const { userId, isLoaded } = useAuth();
  const { resolvedTheme } = useTheme();
  const userDetails = useUserStore((s) => s.userDetails);
  const [chatClient, setChatClient] = useState<StreamChat | null>(null);
  const [videoClient, setVideoClient] = useState<StreamVideoClient | null>(
    null,
  );
  const [streamError, setStreamError] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const router = useRouter();
  const userDetailsRef = useRef(userDetails);
  userDetailsRef.current = userDetails;
  const userIdRef = useRef(userId);
  userIdRef.current = userId;
  const ringHandlerRef = useRef<(event: CallRingEvent) => void>(() => {});

  ringHandlerRef.current = (event: CallRingEvent) => {
    const callId = event.call_cid?.split(":")[1];
    if (!callId) return;

    const myId = userIdRef.current;
    if (!myId) return;

    const custom = event.call?.custom as { triggeredBy?: string } | undefined;
    if (custom?.triggeredBy === myId || event.user?.id === myId) {
      return;
    }

    const encodedCallId = encodeURIComponent(callId);
    if (typeof window !== "undefined") {
      const onCallRoute = window.location.pathname.includes(
        `/messages/call/${encodedCallId}`,
      );
      if (onCallRoute) {
        const params = new URLSearchParams(window.location.search);
        if (params.get("caller") === "true") return;
      }
    }

    const mode = callModeFromRingEvent(event);
    router.push(
      `/messages/call/${encodedCallId}?caller=false&mode=${mode}`,
    );
  };

  const retryStream = useCallback(() => {
    setStreamError(null);
    setChatClient(null);
    setVideoClient(null);
    setRetryCount((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!isLoaded || !userId) return;

    let chat: StreamChat | null = null;
    let video: StreamVideoClient | null = null;
    let cancelled = false;

    setConnecting(true);

    void (async () => {
      try {
        if (!STREAM_API_KEY) {
          setStreamError("Missing NEXT_PUBLIC_STREAM_API_KEY in .env.local");
          return;
        }

        const u = userDetailsRef.current;
        const fields = getLiveProfileFields(u);
        const displayName = buildStreamDisplayName({
          clerkId: userId,
          firstName: fields?.firstName,
          lastName: fields?.lastName,
          companyName: fields?.companyName,
          nickName: fields?.nickName,
        });
        const profileImage = fields?.image;

        const token = await fetchStreamToken({
          userId,
          name: displayName,
          image: profileImage,
        });

        if (cancelled) return;

        chat = StreamChat.getInstance(STREAM_API_KEY);
        video = StreamVideoClient.getOrCreateInstance({
          apiKey: STREAM_API_KEY,
          user: { id: userId, name: displayName, image: profileImage },
          tokenProvider: () => {
            const live = getLiveProfileFields(userDetailsRef.current);
            return fetchStreamToken({
              userId,
              name: buildStreamDisplayName({
                clerkId: userId,
                firstName: live?.firstName,
                lastName: live?.lastName,
                companyName: live?.companyName,
                nickName: live?.nickName,
              }),
              image: live?.image,
            });
          },
        });

        video.on("call.ring", (event: CallRingEvent) => {
          ringHandlerRef.current(event);
        });

        if (!cancelled) {
          setVideoClient(video);
        }

        await chat.connectUser(
          { id: userId, name: displayName, image: profileImage },
          token,
        );

        void upsertStreamUser({
          userId,
          name: displayName,
          image: profileImage,
        }).catch(() => {});

        if (!cancelled) {
          setStreamError(null);
          setChatClient(chat);
        }
      } catch (err) {
        if (!cancelled) {
          console.error("Stream init failed:", err);
          setStreamError(
            err instanceof Error ? err.message : "Failed to connect to Stream",
          );
        }
      } finally {
        if (!cancelled) setConnecting(false);
      }
    })();

    return () => {
      cancelled = true;
      setConnecting(false);
      chat?.disconnectUser().catch(() => {});
      video?.disconnectUser().catch(() => {});
      setChatClient(null);
      setVideoClient(null);
    };
  }, [isLoaded, userId, retryCount]);

  const status: StreamStatus = {
    chatReady: Boolean(chatClient),
    videoReady: Boolean(videoClient),
    connecting: connecting && !chatClient,
    error: streamError,
  };

  const chatTheme =
    resolvedTheme === "light"
      ? "str-chat__theme-light"
      : "str-chat__theme-dark";

  const inner = videoClient ? (
    <StreamVideo client={videoClient}>
      <ActiveLiveHostsProvider>{children}</ActiveLiveHostsProvider>
    </StreamVideo>
  ) : (
    children
  );

  const wrapped = chatClient ? (
    <Chat client={chatClient} theme={chatTheme}>
      <ChatMemberProfilesProvider>
        <ProfileSyncEffect chatClient={chatClient} />
        {inner}
      </ChatMemberProfilesProvider>
    </Chat>
  ) : (
    <ChatMemberProfilesProvider>
      <ProfileSyncEffect chatClient={null} />
      {inner}
    </ChatMemberProfilesProvider>
  );

  return (
    <StreamStatusContext.Provider value={status}>
      {wrapped}
      {streamError && !chatClient && userId && isLoaded ? (
        <div className="fixed bottom-4 right-4 z-50 max-w-sm rounded-xl border border-destructive/40 bg-card p-3 text-sm shadow-lg">
          <p className="font-semibold text-destructive">Stream offline</p>
          <p className="mt-1 text-muted-foreground">{streamError}</p>
          <button
            type="button"
            className="mt-2 text-xs font-bold text-primary hover:underline"
            onClick={retryStream}
          >
            Retry connection
          </button>
        </div>
      ) : null}
      {connecting && !chatClient && userId && isLoaded ? (
        <div
          className="pointer-events-none fixed bottom-4 left-[316px] z-40 rounded-full bg-card/90 px-3 py-1.5 text-xs font-medium text-muted-foreground shadow-md backdrop-blur"
          aria-live="polite"
        >
          Connecting chat…
        </div>
      ) : null}
    </StreamStatusContext.Provider>
  );
}
