"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { useAuth } from "@/providers/auth-provider";
import { useTheme } from "next-themes";
import { appearanceIsDark } from "@/constants/appearance-themes";
import { Chat } from "stream-chat-react";
import { StreamChat } from "stream-chat";
import { STREAM_API_KEY } from "@/constants/api";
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
import { IncomingCallProvider } from "@/hooks/use-incoming-call";
import { CallRingBridge } from "@/components/call/call-ring-bridge";
import { CallAudioUnlock } from "@/components/call/call-audio-unlock";
import {
  AgoraRtcProvider,
  useAgoraRtc,
} from "@/lib/rtc/agora-rtc-context";

type StreamProvidersProps = {
  children: React.ReactNode;
};

type StreamStatus = {
  chatReady: boolean;
  rtcReady: boolean;
  /** @deprecated Use rtcReady */
  videoReady: boolean;
  connecting: boolean;
  error: string | null;
};

const StreamStatusContext = createContext<StreamStatus>({
  chatReady: false,
  rtcReady: false,
  videoReady: false,
  connecting: false,
  error: null,
});

export function useStreamStatus() {
  return useContext(StreamStatusContext);
}

function RtcReadyBridge({
  onReady,
}: {
  onReady: (ready: boolean) => void;
}) {
  const { ready } = useAgoraRtc();
  useEffect(() => {
    onReady(ready);
  }, [ready, onReady]);
  return null;
}

export function StreamProviders({ children }: StreamProvidersProps) {
  const { userId, isLoaded } = useAuth();
  const { theme, resolvedTheme } = useTheme();
  const userDetails = useUserStore((s) => s.userDetails);
  const [chatClient, setChatClient] = useState<StreamChat | null>(null);
  const [rtcReady, setRtcReady] = useState(false);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const userDetailsRef = useRef(userDetails);
  userDetailsRef.current = userDetails;

  const retryStream = useCallback(() => {
    setStreamError(null);
    setChatClient(null);
    setRtcReady(false);
    setRetryCount((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!isLoaded || !userId) return;

    let chat: StreamChat | null = null;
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
      setChatClient(null);
      setRtcReady(false);
    };
  }, [isLoaded, userId, retryCount]);

  const status: StreamStatus = {
    chatReady: Boolean(chatClient),
    rtcReady,
    videoReady: rtcReady,
    connecting: connecting && !chatClient,
    error: streamError,
  };

  const chatTheme =
    appearanceIsDark(theme, resolvedTheme)
      ? "str-chat__theme-dark"
      : "str-chat__theme-light";

  const inner = userId ? (
    <AgoraRtcProvider userId={userId}>
      <RtcReadyBridge onReady={setRtcReady} />
      <IncomingCallProvider>
        <CallAudioUnlock />
        <CallRingBridge />
        <ActiveLiveHostsProvider>{children}</ActiveLiveHostsProvider>
      </IncomingCallProvider>
    </AgoraRtcProvider>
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
