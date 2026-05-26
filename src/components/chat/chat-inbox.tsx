"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { ChannelList } from "stream-chat-react";
import { useChatContext } from "stream-chat-react";
import type { Channel, ChannelFilters, ChannelSort } from "stream-chat";
import { Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { startDirectChat } from "@/lib/start-chat";
import { useChatContacts } from "@/hooks/useChatContacts";
import { BroadcastChannelListItem } from "@/components/chat/broadcast-channel-list-item";
import { ChatContactsList } from "@/components/chat/chat-contacts-list";
import { useChatMemberProfiles } from "@/providers/chat-member-profiles-provider";
import type { AppUser } from "@/types/user";

function collectOtherMemberIds(channel: Channel, myId?: string) {
  return Object.values(channel.state.members)
    .map((m) => m.user_id || m.user?.id)
    .filter((id): id is string => !!id && id !== myId && id !== "ai-assistant");
}

const sort: ChannelSort = { last_message_at: -1 };

type InboxTab = "chats" | "following" | "followers";

const tabs: { id: InboxTab; label: string }[] = [
  { id: "chats", label: "Chats" },
  { id: "following", label: "Following" },
  { id: "followers", label: "Followers" },
];

export function ChatInbox() {
  const { userId } = useAuth();
  const { client } = useChatContext();
  const router = useRouter();
  const [tab, setTab] = useState<InboxTab>("chats");
  const [startingId, setStartingId] = useState<string | null>(null);
  const { following, followers, loading, error, refresh, myId } =
    useChatContacts();
  const { ensureProfiles } = useChatMemberProfiles();

  const syncProfilesFromChannels = useCallback(
    (channels: Channel[]) => {
      const ids = channels.flatMap((ch) =>
        collectOtherMemberIds(ch, userId ?? undefined),
      );
      if (ids.length) void ensureProfiles(ids);
      return channels;
    },
    [ensureProfiles, userId],
  );

  if (!userId || !client) return null;

  const filters: ChannelFilters = {
    type: "messaging",
    members: { $in: [userId] },
  };

  const handleStartChat = async (user: AppUser) => {
    if (!user.clerkId || user.clerkId === myId) return;
    setStartingId(user.clerkId);
    try {
      const channelId = await startDirectChat(client, userId, {
        clerkId: user.clerkId,
        firstName: user.firstName,
        lastName: user.lastName,
        companyName: user.companyName,
        nickName: user.nickName,
        image: user.image,
      });
      router.push(`/messages/${channelId}`);
    } catch (err) {
      console.error(err);
      toast.error("Could not open chat. Try again.");
    } finally {
      setStartingId(null);
    }
  };

  return (
    <div className="flex h-full w-full flex-col">
      <div className="border-b border-border px-3 py-2">
        <Button variant="outline" size="sm" className="w-full gap-2" asChild>
          <Link href="/messages/create-group">
            <Users className="h-4 w-4" />
            New group
          </Link>
        </Button>
      </div>
      <div className="flex">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={cn(
              "flex-1 py-3 text-center text-xs font-bold transition-colors",
              tab === t.id
                ? "border-b-2 border-primary text-primary"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && tab !== "chats" ? (
        <div className="px-3 py-2 text-center text-xs text-destructive">
          {error}
          <button
            type="button"
            className="ml-2 underline"
            onClick={() => void refresh()}
          >
            Retry
          </button>
        </div>
      ) : null}

      {tab === "chats" ? (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <ChannelList
            filters={filters}
            sort={sort}
            options={{ state: true, presence: true, watch: true }}
            channelRenderFilterFn={syncProfilesFromChannels}
            renderChannels={(channels) => (
              <div className="flex flex-col">
                {channels.length === 0 ? (
                  <p className="px-4 py-8 text-center text-sm text-muted-foreground">
                    No conversations yet. Message someone you follow.
                  </p>
                ) : (
                  channels.map((channel) => (
                    <BroadcastChannelListItem
                      key={channel.cid}
                      channel={channel}
                      onSelect={() => {
                        if (channel.id) router.push(`/messages/${channel.id}`);
                      }}
                    />
                  ))
                )}
              </div>
            )}
          />
        </div>
      ) : tab === "following" ? (
        <ChatContactsList
          users={following}
          loading={loading}
          emptyLabel="You're not following anyone yet. Find people under Members."
          startingId={startingId}
          onStartChat={(u) => void handleStartChat(u)}
        />
      ) : (
        <ChatContactsList
          users={followers}
          loading={loading}
          emptyLabel="No followers yet."
          startingId={startingId}
          onStartChat={(u) => void handleStartChat(u)}
        />
      )}
    </div>
  );
}
