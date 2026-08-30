"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useChatContext } from "stream-chat-react";
import { useAuth } from "@/providers/auth-provider";
import { fetchCallHistory } from "@/lib/rtc/agora-api";
import { startDirectChat } from "@/lib/start-chat";
import { streamVideoCallId } from "@/lib/call-display";
import { useStreamStatus } from "@/components/providers/stream-providers";
import { Phone, Video } from "lucide-react";
import { Button } from "@/components/ui/button";

type HistoryItem = {
  channelName?: string;
  callerId?: string;
  memberIds?: string[];
  callMode?: string;
  historyStatus?: string;
  durationMs?: number;
  createdAt?: string;
};

function labelFor(item: HistoryItem) {
  const missed = item.historyStatus === "missed";
  const video = item.callMode !== "audio";
  if (missed && video) return "Missed video call";
  if (missed && !video) return "Missed audio call";
  if (video) return "Video call";
  return "Audio call";
}

export function CallHistorySettings() {
  const { chatReady } = useStreamStatus();
  if (!chatReady) {
    return <CallHistoryList onCallBack={undefined} busy={false} />;
  }
  return <CallHistorySettingsWithChat />;
}

function CallHistorySettingsWithChat() {
  const { userId } = useAuth();
  const router = useRouter();
  const { client: chatClient } = useChatContext();
  const [busy, setBusy] = useState(false);

  const callBack = async (item: HistoryItem) => {
    if (!userId || !chatClient) return;
    const peer =
      (item.memberIds || []).find((id) => id && id !== userId) || item.callerId;
    if (!peer) return;
    setBusy(true);
    try {
      const channelId = await startDirectChat(chatClient, userId, { clerkId: peer });
      const callId = streamVideoCallId(channelId);
      const mode = item.callMode === "audio" ? "audio" : "video";
      router.push(
        `/messages/call/${encodeURIComponent(callId)}?caller=true&mode=${mode}`,
      );
    } catch (err) {
      console.error(err);
    } finally {
      setBusy(false);
    }
  };

  return <CallHistoryList onCallBack={callBack} busy={busy} />;
}

function CallHistoryList({
  onCallBack,
  busy,
}: {
  onCallBack?: (item: HistoryItem) => void | Promise<void>;
  busy: boolean;
}) {
  const [items, setItems] = useState<HistoryItem[]>([]);

  useEffect(() => {
    void fetchCallHistory()
      .then((data) => setItems((data.items || []) as HistoryItem[]))
      .catch(() => setItems([]));
  }, []);

  return (
    <div className="mt-6 space-y-3">
      <h3 className="text-base font-semibold">Call history</h3>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">No calls yet</p>
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border">
          {items.map((item) => {
            const video = item.callMode !== "audio";
            return (
              <li
                key={`${item.channelName}-${item.createdAt}`}
                className="flex items-center justify-between gap-3 px-4 py-3"
              >
                <div>
                  <p className="font-medium">{labelFor(item)}</p>
                  <p className="text-xs text-muted-foreground">
                    {item.historyStatus || "completed"}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy || !onCallBack}
                  onClick={() => void onCallBack?.(item)}
                >
                  {video ? (
                    <Video className="h-4 w-4" />
                  ) : (
                    <Phone className="h-4 w-4" />
                  )}
                  Call back
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
