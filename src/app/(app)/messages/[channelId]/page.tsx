"use client";

import { use } from "react";
import { ChannelView } from "@/components/chat/channel-view";

export default function ChannelPage({
  params,
}: {
  params: Promise<{ channelId: string }>;
}) {
  const { channelId } = use(params);

  return (
    <div className="flex h-[calc(100vh)] flex-col overflow-hidden">
      <ChannelView channelId={channelId} />
    </div>
  );
}
