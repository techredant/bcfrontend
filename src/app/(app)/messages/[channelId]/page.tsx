"use client";

import { use } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ChannelView } from "@/components/chat/channel-view";
import { Button } from "@/components/ui/button";

export default function ChannelPage({
  params,
}: {
  params: Promise<{ channelId: string }>;
}) {
  const { channelId } = use(params);

  return (
    <div className="flex h-[calc(100vh)] flex-col">
      <header className="flex items-center gap-2 border-b border-border px-2 py-2">
        <Link href="/messages">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <span className="font-bold">Chat</span>
      </header>
      <div className="flex-1 overflow-hidden">
        <ChannelView channelId={channelId} />
      </div>
    </div>
  );
}
