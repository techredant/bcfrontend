"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { ChannelList } from "stream-chat-react";
import { useChatContext } from "stream-chat-react";
import type { Channel, ChannelFilters, ChannelSort } from "stream-chat";
import { MessageSquarePlus, Search, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { startDirectChat } from "@/lib/start-chat";
import { resolveChatDisplayName } from "@/lib/stream";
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

const sort: ChannelSort = { pinned_at: -1, last_message_at: -1 };

type InboxTab = "chats" | "following" | "followers";

const tabs: { id: InboxTab; label: string }[] = [
  { id: "chats", label: "Chats" },
  { id: "following", label: "Following" },
  { id: "followers", label: "Followers" },
];

function activeChannelIdFromPath(pathname: string | null): string | null {
  if (!pathname?.startsWith("/messages/")) return null;
  const match = pathname.match(/^\/messages\/([^/]+)$/);
  return match?.[1] ? decodeURIComponent(match[1]) : null;
}

export function ChatInbox() {
  const { userId } = useAuth();
  const { client } = useChatContext();
  const router = useRouter();
  const pathname = usePathname();
  const activeChannelId = activeChannelIdFromPath(pathname);

  const [tab, setTab] = useState<InboxTab>("chats");
  const [search, setSearch] = useState("");
  const [startingId, setStartingId] = useState<string | null>(null);
  const { following, followers, loading, error, refresh, myId } =
    useChatContacts();
  const { ensureProfiles, getProfile } = useChatMemberProfiles();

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

  const channelRenderFilterFn = useCallback(
    (channels: Channel[]) => {
      syncProfilesFromChannels(channels);

      if (!search.trim()) return channels;

      const q = search.toLowerCase();

      return channels.filter((channel) => {
        const otherMembers = Object.values(channel.state.members).filter(
          (m) => (m.user_id || m.user?.id) !== userId,
        );

        return otherMembers.some((m) => {
          const id = m.user?.id || m.user_id || "";
          const profile = getProfile(id);
          const name = resolveChatDisplayName(
            id,
            m.user?.name,
            profile,
          ).toLowerCase();
          return name.includes(q) || id.toLowerCase().includes(q);
        });
      });
    },
    [search, userId, getProfile, syncProfilesFromChannels],
  );

  const tabCounts = useMemo(
    () => ({
      following: following.length,
      followers: followers.length,
    }),
    [following.length, followers.length],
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
    <div className="flex h-full w-full flex-col bg-card/30">
      <div className="shrink-0 space-y-3 border-b border-border/60 px-4 pb-3 pt-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="text-lg font-bold tracking-tight">Messages</h1>
            <p className="text-xs text-muted-foreground">
              Chats with people you follow
            </p>
          </div>
          <Button
            size="sm"
            className="h-9 shrink-0 gap-1.5 rounded-full px-3 shadow-sm"
            asChild
          >
            <Link href="/messages/create-group">
              <Users className="h-3.5 w-3.5" />
              New group
            </Link>
          </Button>
        </div>

        <div className="flex rounded-xl bg-muted/70 p-1">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                "flex flex-1 items-center justify-center gap-1 rounded-lg py-2 text-xs font-semibold transition-all",
                tab === t.id
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {t.label}
              {t.id === "following" && tabCounts.following > 0 ? (
                <span className="text-[10px] text-muted-foreground">
                  {tabCounts.following}
                </span>
              ) : null}
              {t.id === "followers" && tabCounts.followers > 0 ? (
                <span className="text-[10px] text-muted-foreground">
                  {tabCounts.followers}
                </span>
              ) : null}
            </button>
          ))}
        </div>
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
        <div className="flex min-h-0 flex-1 flex-col px-2 py-2">
          <div className="mb-2 px-1">
            <div className="flex items-center gap-2 rounded-full border border-border/60 bg-background/80 px-3 py-2 shadow-sm">
              <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search conversations..."
                className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              />
            </div>
          </div>
          <div className="broadcast-inbox-channel-list min-h-0 flex-1 overflow-y-auto">
            <ChannelList
              filters={filters}
              sort={sort}
              options={{ state: true, presence: true, watch: true }}
              channelRenderFilterFn={channelRenderFilterFn}
              renderChannels={(channels) => (
                <ul className="flex w-full flex-col space-y-0.5">
                  {channels.length === 0 ? (
                    <li className="px-2">
                      <div className="flex flex-col items-center rounded-2xl border border-dashed border-border/70 bg-background/40 px-4 py-10 text-center">
                        <MessageSquarePlus className="mb-3 h-8 w-8 text-muted-foreground/50" />
                        <p className="text-sm font-medium text-foreground">
                          {search.trim()
                            ? "No matches"
                            : "No conversations yet"}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {search.trim()
                            ? "Try a different search term."
                            : "Start from Following or Followers."}
                        </p>
                      </div>
                    </li>
                  ) : (
                    channels.map((channel) => (
                      <li key={channel.cid} className="w-full">
                        <BroadcastChannelListItem
                          channel={channel}
                          active={
                            !!channel.id && channel.id === activeChannelId
                          }
                          onSelect={() => {
                            if (channel.id)
                              router.push(`/messages/${channel.id}`);
                          }}
                        />
                      </li>
                    ))
                  )}
                </ul>
              )}
            />
          </div>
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
