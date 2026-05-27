"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useChatContext } from "stream-chat-react";
import { ArrowLeft, Phone, User, Users, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getRemoteChatMember, streamVideoCallId } from "@/lib/call-display";
import {
  getGroupChannelImage,
  getGroupChannelName,
  isGroupChannel,
  memberCountLabel,
} from "@/lib/group-chat";
import { resolveChatDisplayName } from "@/lib/stream";
import { cn } from "@/lib/utils";
import { useChatMemberProfiles } from "@/providers/chat-member-profiles-provider";
import { PresenceAvatar } from "@/components/presence/presence-avatar";

export function ChannelCallToolbar({ channelId }: { channelId: string }) {
  const { client } = useChatContext();
  const { getProfile, ensureProfiles } = useChatMemberProfiles();
  const router = useRouter();
  const [displayName, setDisplayName] = useState("Chat");
  const [subtitle, setSubtitle] = useState<string | undefined>();
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>();
  const [otherUserId, setOtherUserId] = useState<string | undefined>();
  const [isGroup, setIsGroup] = useState(false);
  const isAiChannel = channelId.startsWith("ai-assistant-");

  useEffect(() => {
    if (!client || !channelId) return;

    const channel = client.channel("messaging", channelId);
    void channel.watch().then(async () => {
      if (channelId.startsWith("ai-assistant-")) {
        setDisplayName("AI Assistant");
        setAvatarUrl(undefined);
        setOtherUserId(undefined);
        setIsGroup(false);
        setSubtitle(undefined);
        return;
      }

      const myId = client.userID!;
      const group = isGroupChannel(channel, myId);
      setIsGroup(group);

      if (group) {
        setDisplayName(getGroupChannelName(channel));
        setSubtitle(memberCountLabel(channel));
        setAvatarUrl(getGroupChannelImage(channel));
        setOtherUserId(undefined);
        return;
      }

      const remote = getRemoteChatMember(channel, myId);
      const otherId = remote?.user?.id || remote?.user_id || "";
      setOtherUserId(otherId || undefined);
      setSubtitle(undefined);

      if (otherId) await ensureProfiles([otherId]);

      const profile = getProfile(otherId);
      setDisplayName(
        resolveChatDisplayName(otherId, remote?.user?.name, profile),
      );
      setAvatarUrl(profile?.image || remote?.user?.image || undefined);
    });
  }, [client, channelId, ensureProfiles, getProfile]);

  const startCall = (mode: "video" | "audio") => {
    if (!channelId || isAiChannel) return;
    const callId = streamVideoCallId(channelId);
    router.push(
      `/messages/call/${encodeURIComponent(callId)}?caller=true&mode=${mode}`,
    );
  };

  const onHeaderClick = () => {
    if (isGroup) {
      router.push(`/messages/group/${encodeURIComponent(channelId)}`);
      return;
    }
    if (otherUserId) router.push(`/profile/${otherUserId}`);
  };

  return (
    <div className="flex items-center gap-2 border-b border-border/60 bg-card/70 px-3 py-2.5 backdrop-blur-md">
      <Link href="/messages">
        <Button variant="ghost" size="icon" aria-label="Back">
          <ArrowLeft className="h-5 w-5" />
        </Button>
      </Link>

      <button
        type="button"
        className="flex min-w-0 flex-1 items-center gap-2 text-left"
        onClick={onHeaderClick}
      >
        {!isGroup && otherUserId ? (
          <PresenceAvatar
            userId={otherUserId}
            size={36}
            image={avatarUrl}
            fallback={displayName}
          />
        ) : avatarUrl ? (
          <Image
            src={avatarUrl}
            alt=""
            width={36}
            height={36}
            className="h-9 w-9 shrink-0 rounded-full object-cover"
            unoptimized
          />
        ) : (
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted">
            {isGroup ? (
              <Users className="h-4 w-4 text-muted-foreground" />
            ) : (
              <User className="h-4 w-4 text-muted-foreground" />
            )}
          </div>
        )}
        <div className="min-w-0">
          <span className="block truncate font-semibold">{displayName}</span>
          {subtitle ? (
            <span className="block truncate text-xs text-muted-foreground">
              {subtitle}
            </span>
          ) : null}
        </div>
      </button>

      {!isAiChannel ? (
        <div
          className={cn(
            "flex items-center rounded-full border border-border bg-muted/40",
          )}
        >
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-9 w-9 rounded-full"
            aria-label="Video call"
            onClick={() => startCall("video")}
          >
            <Video className="h-[18px] w-[18px]" />
          </Button>
          <div className="h-5 w-px bg-border" />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-9 w-9 rounded-full"
            aria-label="Voice call"
            onClick={() => startCall("audio")}
          >
            <Phone className="h-[18px] w-[18px]" />
          </Button>
        </div>
      ) : null}
    </div>
  );
}
