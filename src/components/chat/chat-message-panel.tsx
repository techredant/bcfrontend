"use client";

import { MessageCircle, MessagesSquare } from "lucide-react";
import { ChannelView } from "@/components/chat/channel-view";
import { ChatLoadingPanel, RequireChat } from "@/components/providers/require-chat";

export function ChatMessagePanel({ channelId }: { channelId: string | null }) {
  return (
    <aside className="sticky top-0 hidden h-screen min-w-0 flex-1 flex-col overflow-hidden border-l border-border/60 bg-background xl:flex">
      {channelId ? (
        <RequireChat fallback={<ChatLoadingPanel />}>
          <div className="flex h-full flex-col bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-muted/40 via-background to-background">
            <ChannelView channelId={channelId} />
          </div>
        </RequireChat>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center px-8">
          <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-3xl bg-muted/60 ring-1 ring-border/60">
            <MessagesSquare className="h-9 w-9 text-muted-foreground/70" />
          </div>
          <p className="text-center text-xl font-semibold tracking-tight">
            Your messages
          </p>
          <p className="mt-2 max-w-sm text-center text-sm leading-relaxed text-muted-foreground">
            Pick a conversation on the left, or browse{" "}
            <span className="font-medium text-foreground">Following</span> and{" "}
            <span className="font-medium text-foreground">Followers</span> to
            start a new chat.
          </p>
          <div className="mt-8 flex items-center gap-2 rounded-full border border-dashed border-border/70 px-4 py-2 text-xs text-muted-foreground">
            <MessageCircle className="h-3.5 w-3.5" />
            End-to-end community messaging
          </div>
        </div>
      )}
    </aside>
  );
}
