"use client";

import { MessageCircle } from "lucide-react";
import { ChatInbox } from "@/components/chat/chat-inbox";

export default function MessagesPage() {
  return (
    <div className="flex h-[calc(100vh)] flex-col">
      <header className="shrink-0 border-b border-border px-4 py-3">
        <h1 className="text-xl font-bold">Chat</h1>
        <p className="text-sm text-muted-foreground">
          Message people you follow and your followers
        </p>
      </header>
      <div className="flex min-h-0 flex-1">
        <ChatInbox />
        <div className="hidden min-w-0 flex-1 flex-col items-center justify-center text-muted-foreground lg:flex">
          <MessageCircle className="mb-4 h-16 w-16 opacity-40" />
          <p className="text-lg font-medium text-foreground">
            Select a conversation
          </p>
          <p className="mt-1 max-w-sm text-center text-sm">
            Open <strong className="text-foreground">Following</strong> or{" "}
            <strong className="text-foreground">Followers</strong> to start a
            new chat, or pick an existing thread under{" "}
            <strong className="text-foreground">Chats</strong>.
          </p>
        </div>
      </div>
    </div>
  );
}
