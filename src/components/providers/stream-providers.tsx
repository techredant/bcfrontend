"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import {
  buildStreamDisplayName,
  fetchStreamToken,
  upsertStreamUser,
} from "@/lib/stream";
import { useUserStore } from "@/stores/userStore";
import { ChatMemberProfilesProvider } from "@/providers/chat-member-profiles-provider";
import { Button } from "@/components/ui/button";
import "stream-chat-react/dist/css/index.css";
import "@stream-io/video-react-sdk/dist/css/styles.css";

type StreamProvidersProps = {
  children: React.ReactNode;
};

function StreamLoading({ message }: { message: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-6 text-foreground">
      <div className="h-10 w-10 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      <p className="text-center text-sm text-muted-foreground">{message}</p>
    </div>
  );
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
  const [skipStream, setSkipStream] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const router = useRouter();
  const userDetailsRef = useRef(userDetails);
  userDetailsRef.current = userDetails;

  const displayName = useMemo(() => {
    if (!userDetails || !userId) return "Member";
    return buildStreamDisplayName({
      clerkId: userId,
      firstName: userDetails.firstName,
      lastName: userDetails.lastName,
      companyName: userDetails.companyName,
      nickName: userDetails.nickName,
    });
  }, [userDetails, userId]);

  const retryStream = useCallback(() => {
    setSkipStream(false);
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

    void (async () => {
      try {
        if (!STREAM_API_KEY) {
          setStreamError("Missing NEXT_PUBLIC_STREAM_API_KEY in .env.local");
          return;
        }

        const u = userDetailsRef.current;
        const token = await fetchStreamToken({
          userId,
          name: buildStreamDisplayName({
            clerkId: userId,
            firstName: u?.firstName,
            lastName: u?.lastName,
            companyName: u?.companyName,
            nickName: u?.nickName,
          }),
          image: u?.image,
        });

        chat = StreamChat.getInstance(STREAM_API_KEY);
        await chat.connectUser(
          { id: userId, name: displayName, image: u?.image },
          token,
        );

        void upsertStreamUser({
          userId,
          name: displayName,
          image: u?.image,
        }).catch(() => {});

        video = StreamVideoClient.getOrCreateInstance({
          apiKey: STREAM_API_KEY,
          user: { id: userId, name: displayName, image: u?.image },
          tokenProvider: () =>
            fetchStreamToken({
              userId,
              name: displayName,
              image: u?.image,
            }),
        });

        video.on("call.ring", (event: CallRingEvent) => {
          const callId = event.call_cid?.split(":")[1];
          if (!callId) return;
          const mode = callModeFromRingEvent(event);
          router.push(
            `/messages/call/${encodeURIComponent(callId)}?caller=false&mode=${mode}`,
          );
        });

        if (!cancelled) {
          setStreamError(null);
          setChatClient(chat);
          setVideoClient(video);
        }
      } catch (err) {
        if (!cancelled) {
          console.error("Stream init failed:", err);
          setStreamError(
            err instanceof Error ? err.message : "Failed to connect to Stream",
          );
        }
      }
    })();

    return () => {
      cancelled = true;
      chat?.disconnectUser().catch(() => {});
      video?.disconnectUser().catch(() => {});
      setChatClient(null);
      setVideoClient(null);
    };
  }, [isLoaded, userId, displayName, router, retryCount]);

  // Don't block forever — after 12s allow feed/settings without Stream
  useEffect(() => {
    if (!userId || chatClient || skipStream || streamError) return;
    const t = setTimeout(() => setSkipStream(true), 12000);
    return () => clearTimeout(t);
  }, [userId, chatClient, skipStream, streamError]);

  if (!isLoaded) {
    return <StreamLoading message="Loading account…" />;
  }

  if (!userId) {
    return <>{children}</>;
  }

  if (streamError && !chatClient) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-6 text-center text-foreground">
        <p className="text-lg font-semibold">Could not connect to Stream</p>
        <p className="max-w-md text-sm text-muted-foreground">{streamError}</p>
        <div className="flex gap-2">
          <Button onClick={retryStream}>Retry</Button>
          <Button variant="outline" onClick={() => setSkipStream(true)}>
            Continue without chat
          </Button>
        </div>
      </div>
    );
  }

  if (!chatClient && !skipStream) {
    return <StreamLoading message="Connecting to Stream (chat & live)…" />;
  }

  if (!chatClient) {
    return <>{children}</>;
  }

  const chatTheme =
    resolvedTheme === "light"
      ? "str-chat__theme-light"
      : "str-chat__theme-dark";

  const content = videoClient ? (
    <StreamVideo client={videoClient}>{children}</StreamVideo>
  ) : (
    children
  );

  return (
    <Chat client={chatClient} theme={chatTheme}>
      <ChatMemberProfilesProvider>{content}</ChatMemberProfilesProvider>
    </Chat>
  );
}
