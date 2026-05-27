"use client";

import { useCallback, useEffect, useMemo } from "react";
import { formatDistanceToNowStrict } from "date-fns";
import type { Channel } from "stream-chat";
import { useChatContext } from "stream-chat-react";
import {
  Bell,
  BellOff,
  MoreHorizontal,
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

  if (msg.type === "system") {
    const text = msg.text?.trim();
    return text || "Update";
  }

  const text = msg.text?.trim();
  if (text) {
    const prefix = msg.user?.id === myId ? "You: " : "";
    return `${prefix}${text}`;
  }

  if (msg.attachments?.length) {
    const type = msg.attachments[0]?.type;
    if (type === "image") return "Photo";
    if (type === "video") return "Video";
    return "Attachment";
  }

  return "New message";
}

function compactTime(date: Date): string {
  const raw = formatDistanceToNowStrict(date, { addSuffix: false });
  return raw
    .replace(" seconds", "s")
    .replace(" second", "s")
    .replace(" minutes", "m")
    .replace(" minute", "m")
    .replace(" hours", "h")
    .replace(" hour", "h")
    .replace(" days", "d")
    .replace(" day", "d")
    .replace(" months", "mo")
    .replace(" month", "mo")
    .replace(" years", "y")
    .replace(" year", "y");
}

type Props = {
  channel: Channel;
  active?: boolean;
  onSelect: () => void;
};

export function BroadcastChannelListItem({
  channel,
  active = false,
  onSelect,
}: Props) {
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
    <div
      className={cn(
        "group relative w-full rounded-xl transition-colors",
        active
          ? "bg-primary/10 ring-1 ring-primary/25"
          : "hover:bg-accent/60",
      )}
    >
      <button
        type="button"
        onClick={onSelect}
        className="flex w-full items-center gap-3 px-3 py-2.5 pr-10 text-left"
      >
        <div className="relative shrink-0">
          {group ? (
            avatarUrl ? (
              <Avatar className="h-10 w-10 ring-2 ring-background">
                <AvatarImage src={avatarUrl} alt={displayName} />
                <AvatarFallback>
                  <Users className="h-4 w-4" />
                </AvatarFallback>
              </Avatar>
            ) : (
              <Avatar className="h-10 w-10 ring-2 ring-background">
                <AvatarFallback className="bg-gradient-to-br from-primary/20 to-primary/5 text-xs font-bold text-primary">
                  {displayName.slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
            )
          ) : (
            <PresenceAvatar
              userId={remoteId}
              size={40}
              image={avatarUrl}
              fallback={displayName}
            />
          )}
          {isPinned ? (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm">
              <Pin className="h-2.5 w-2.5" />
            </span>
          ) : null}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span
              className={cn(
                "truncate text-sm",
                unread > 0 ? "font-bold" : "font-semibold",
              )}
            >
              {displayName}
            </span>
            {lastAt ? (
              <time className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
                {compactTime(new Date(lastAt))}
              </time>
            ) : null}
          </div>
          <div className="mt-0.5 flex items-center justify-between gap-2">
            <p
              className={cn(
                "truncate text-xs",
                unread > 0
                  ? "font-medium text-foreground"
                  : "text-muted-foreground",
              )}
            >
              {preview}
            </p>
            {unread > 0 ? (
              <span className="flex h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                {unread > 9 ? "9+" : unread}
              </span>
            ) : null}
          </div>
        </div>
      </button>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className={cn(
              "absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition-opacity hover:bg-background/80 hover:text-foreground",
              active
                ? "opacity-100"
                : "opacity-0 group-hover:opacity-100 focus:opacity-100",
            )}
            aria-label="Chat options"
            onClick={(e) => e.stopPropagation()}
          >
            <MoreHorizontal className="h-4 w-4" />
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
