"use client";

import { MessageCircle } from "lucide-react";
import { ChannelView } from "@/components/chat/channel-view";
import { ChatLoadingPanel, RequireChat } from "@/components/providers/require-chat";

export function ChatMessagePanel({ channelId }: { channelId: string | null }) {
  return (
    <aside className="sticky top-0 hidden h-screen min-w-0 flex-1 flex-col overflow-hidden xl:flex">
      {channelId ? (
        <RequireChat fallback={<ChatLoadingPanel />}>
          <ChannelView channelId={channelId} />
        </RequireChat>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center px-6 text-muted-foreground">
          <MessageCircle className="mb-4 h-14 w-14 opacity-40" />
          <p className="text-center text-lg font-medium text-foreground">
            Select a conversation
          </p>
          <p className="mt-2 max-w-xs text-center text-sm">
            Open <strong className="text-foreground">Following</strong> or{" "}
            <strong className="text-foreground">Followers</strong> to start a
            new chat, or pick a thread under{" "}
            <strong className="text-foreground">Chats</strong>.
          </p>
        </div>
      )}
    </aside>
  );
}
