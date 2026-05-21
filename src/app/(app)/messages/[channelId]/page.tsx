"use client";

import { use } from "react";
import { ChannelView } from "@/components/chat/channel-view";
import { ChatInbox } from "@/components/chat/chat-inbox";

export default function ChannelPage({
  params,
}: {
  params: Promise<{ channelId: string }>;
}) {
  const { channelId } = use(params);

  return (
    <div className="flex h-[calc(100vh)] flex-col overflow-hidden">
      <div className="flex min-h-0 flex-1">
        <ChatInbox />
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <ChannelView channelId={channelId} />
        </div>
      </div>
    </div>
  );
}
