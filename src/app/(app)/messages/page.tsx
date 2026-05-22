"use client";

import { ChatInbox } from "@/components/chat/chat-inbox";
import { RequireChat } from "@/components/providers/require-chat";

export default function MessagesPage() {
  return (
    <RequireChat>
      <ChatInbox />
    </RequireChat>
  );
}
