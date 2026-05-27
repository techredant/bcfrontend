"use client";

import { useCallback, useEffect, useMemo } from "react";
import { formatDistanceToNow } from "date-fns";
import type { Channel } from "stream-chat";
import { useChatContext } from "stream-chat-react";
import {
  Bell,
  BellOff,
  MoreVertical,
  Pin,
  PinOff,
  Trash2,
  Users,
} from "lucide-react";
import { PresenceAvatar } from "@/components/presence/presence-avatar";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { getRemoteChatMember } from "@/lib/call-display";
import {
  getGroupChannelImage,
  getGroupChannelName,
  isGroupChannel,
} from "@/lib/group-chat";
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

  const group = isGroupChannel(channel, myId);
  const remote = getRemoteChatMember(channel, myId ?? "");
  const remoteId = remote?.user_id || remote?.user?.id;

  useEffect(() => {
    const ids = memberIdsFromChannel(channel, myId);
    if (ids.length) void ensureProfiles(ids);
  }, [channel, myId, ensureProfiles]);

  const profile = getProfile(remoteId);
  const dmDisplayName = resolveChatDisplayName(
    remoteId,
    remote?.user?.name,
    profile,
  );
  const groupDisplayName = getGroupChannelName(channel);
  const groupImage = getGroupChannelImage(channel);
  const displayName = group ? groupDisplayName : dmDisplayName;
  const avatarUrl = group ? groupImage : profile?.image || remote?.user?.image;

  const preview = useMemo(
    () => lastMessagePreview(channel, myId),
    [channel, myId],
  );

  const lastAt =
    channel.state.last_message_at ||
    channel.data?.last_message_at ||
    channel.state.latestMessages?.[0]?.created_at;

  const unread = channel.countUnread();

  const membership = channel.state.membership as
    | { pinned?: boolean; pinned_at?: string }
    | undefined;
  const isPinned = Boolean(membership?.pinned || membership?.pinned_at);
  const isMuted = channel.muteStatus?.().muted ?? false;

  const togglePin = useCallback(() => {
    const opts = client?.userID ? { user_id: client.userID } : undefined;
    void (isPinned ? channel.unpin(opts) : channel.pin(opts));
  }, [channel, client?.userID, isPinned]);

  const toggleMute = useCallback(() => {
    const opts = client?.userID ? { user_id: client.userID } : undefined;
    void (isMuted ? channel.unmute(opts) : channel.mute(opts));
  }, [channel, client?.userID, isMuted]);

  const deleteChat = useCallback(() => {
    void channel.hide(null, true);
  }, [channel]);

  return (
    <div className="flex w-full items-center hover:bg-accent/50">
      <button
        type="button"
        onClick={onSelect}
        className={cn(
          "flex min-w-0 flex-1 items-center gap-3 px-4 py-3 text-left transition-colors",
        )}
      >
        {group ? (
          avatarUrl ? (
            <Avatar className="h-11 w-11 shrink-0">
              <AvatarImage src={avatarUrl} alt={displayName} />
              <AvatarFallback>
                <Users className="h-5 w-5" />
              </AvatarFallback>
            </Avatar>
          ) : (
            <Avatar className="h-11 w-11 shrink-0">
              <AvatarFallback className="bg-primary/10 text-primary">
                {displayName.slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
          )
        ) : (
          <PresenceAvatar
            userId={remoteId}
            size={44}
            image={avatarUrl}
            fallback={displayName}
          />
        )}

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

      {isPinned ? (
        <Pin className="mr-1 h-3.5 w-3.5 shrink-0 text-primary" />
      ) : null}

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="mr-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
            aria-label="Chat options"
            onClick={(e) => e.stopPropagation()}
          >
            <MoreVertical className="h-4 w-4" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuItem onClick={togglePin}>
            {isPinned ? (
              <PinOff className="mr-2 h-4 w-4" />
            ) : (
              <Pin className="mr-2 h-4 w-4" />
            )}
            {isPinned ? "Unpin chat" : "Pin chat"}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={toggleMute}>
            {isMuted ? (
              <Bell className="mr-2 h-4 w-4" />
            ) : (
              <BellOff className="mr-2 h-4 w-4" />
            )}
            {isMuted ? "Unmute chat" : "Mute chat"}
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={deleteChat}
            className="text-destructive focus:text-destructive"
          >
            <Trash2 className="mr-2 h-4 w-4" />
            Delete chat
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
