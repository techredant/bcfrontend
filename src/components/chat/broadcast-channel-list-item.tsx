"use client";

import { useEffect, useMemo } from "react";
import { formatDistanceToNow } from "date-fns";
import type { Channel } from "stream-chat";
import { useChatContext } from "stream-chat-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { getRemoteChatMember } from "@/lib/call-display";
import { resolveChatDisplayName } from "@/lib/stream";
import { cn } from "@/lib/utils";
import { useChatMemberProfiles } from "@/providers/chat-member-profiles-provider";

function memberIdsFromChannel(channel: Channel, myId?: string) {
  return Object.values(channel.state.members)
    .map((m) => m.user_id || m.user?.id)
    .filter((id): id is string => !!id && id !== myId && id !== "ai-assistant");
}

function lastMessagePreview(channel: Channel, myId?: string) {
  const msg =
    channel.state.latestMessages?.[0] ??
    channel.state.messages?.[channel.state.messages.length - 1];
  if (!msg) return "Nothing yet…";

  const text = msg.text?.trim();
  if (text) {
    const prefix = msg.user?.id === myId ? "You: " : "";
    return `${prefix}${text}`;
  }

  if (msg.attachments?.length) {
    const type = msg.attachments[0]?.type;
    if (type === "image") return "📷 Photo";
    if (type === "video") return "🎥 Video";
    return "📎 Attachment";
  }

  return "New message";
}

type Props = {
  channel: Channel;
  onSelect: () => void;
};

export function BroadcastChannelListItem({ channel, onSelect }: Props) {
  const { client } = useChatContext();
  const { getProfile, ensureProfiles } = useChatMemberProfiles();
  const myId = client?.userID;

  const remote = getRemoteChatMember(channel, myId ?? "");
  const remoteId = remote?.user_id || remote?.user?.id;

  useEffect(() => {
    const ids = memberIdsFromChannel(channel, myId);
    if (ids.length) void ensureProfiles(ids);
  }, [channel.cid, myId, ensureProfiles]);

  const profile = getProfile(remoteId);
  const displayName = resolveChatDisplayName(
    remoteId,
    remote?.user?.name,
    profile,
  );
  const avatarUrl = profile?.image || remote?.user?.image || undefined;

  const preview = useMemo(
    () => lastMessagePreview(channel, myId),
    [channel.state.latestMessages, channel.state.messages, myId],
  );

  const lastAt =
    channel.state.last_message_at ||
    channel.data?.last_message_at ||
    channel.state.latestMessages?.[0]?.created_at;

  const unread = channel.countUnread();

  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        "flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-accent/50",
      )}
    >
      <Avatar className="h-11 w-11 shrink-0">
        <AvatarImage src={avatarUrl} alt={displayName} />
        <AvatarFallback className="text-sm font-semibold">
          {displayName.slice(0, 1).toUpperCase()}
        </AvatarFallback>
      </Avatar>

      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <span className="truncate font-bold">{displayName}</span>
          {lastAt && (
            <time className="shrink-0 text-xs text-muted-foreground">
              {formatDistanceToNow(new Date(lastAt), { addSuffix: false })}
            </time>
          )}
        </div>
        <p className="truncate text-sm text-muted-foreground">{preview}</p>
      </div>

      {unread > 0 && (
        <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-bold text-primary-foreground">
          {unread > 9 ? "9+" : unread}
        </span>
      )}
    </button>
  );
}
