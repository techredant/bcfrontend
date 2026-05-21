"use client";

import { ChannelList, ChannelListItem } from "stream-chat-react";
import type { ChannelFilters, ChannelSort } from "stream-chat";
import { useAuth } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { Mail } from "lucide-react";

const sort: ChannelSort = { last_message_at: -1 };

export default function MessagesPage() {
  const { userId } = useAuth();
  const router = useRouter();

  if (!userId) return null;

  const filters: ChannelFilters = {
    type: "messaging",
    members: { $in: [userId] },
  };

  return (
    <div className="flex h-[calc(100vh)] flex-col">
      <header className="border-b border-border px-4 py-3">
        <h1 className="text-xl font-bold">Messages</h1>
        <p className="text-sm text-muted-foreground">
          Discord-style inbox · Stream Chat
        </p>
      </header>
      <div className="flex flex-1">
        <div className="w-full max-w-[360px] border-r border-border">
          <ChannelList
            filters={filters}
            sort={sort}
            options={{ state: true, presence: true, watch: true }}
            renderChannels={(channels) => (
              <div className="flex flex-col">
                {channels.map((channel) => (
                  <ChannelListItem
                    key={channel.cid}
                    channel={channel}
                    onSelect={() => {
                      if (channel.id) router.push(`/messages/${channel.id}`);
                    }}
                  />
                ))}
              </div>
            )}
          />
        </div>
        <div className="hidden flex-1 flex-col items-center justify-center text-muted-foreground md:flex">
          <Mail className="mb-4 h-16 w-16 opacity-40" />
          <p className="text-lg font-medium text-foreground">
            Select a conversation
          </p>
          <p className="mt-1 max-w-sm text-center text-sm">
            Typing indicators, read receipts, reactions, and link previews are
            handled by Stream — synced with your mobile app.
          </p>
        </div>
      </div>
    </div>
  );
}
