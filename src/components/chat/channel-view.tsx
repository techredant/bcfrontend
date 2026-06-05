"use client";

import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/providers/auth-provider";
import { useChatContext } from "stream-chat-react";
import {
  Channel,
  MessageComposer,
  MessageList,
  Thread,
  Window,
} from "stream-chat-react";
import { ChannelCallToolbar } from "@/components/chat/channel-call-toolbar";
import { GroupSystemMessage } from "@/components/chat/group-system-message";
import { postNotifyChatMessage } from "@/lib/chat-notify";
import { isGroupChannel } from "@/lib/group-chat";
import { useUiStore } from "@/stores/uiStore";

function messagePreview(text?: string) {
  const t = text?.trim();
  if (!t) return "New message";
  return t.length > 120 ? `${t.slice(0, 117)}…` : t;
}

export function ChannelView({ channelId }: { channelId: string }) {
  const { client, setActiveChannel } = useChatContext();
  const { userId } = useAuth();
  const setActiveChatChannelId = useUiStore((s) => s.setActiveChatChannelId);
  const [isGroup, setIsGroup] = useState(false);

  useEffect(() => {
    if (!client || !channelId) return;
    const channel = client.channel("messaging", channelId);
    void channel.watch().then(() => {
      setActiveChannel(channel);
      setActiveChatChannelId(channelId);
      setIsGroup(isGroupChannel(channel, client.userID ?? undefined));
    });
    return () => {
      setActiveChannel(undefined);
    };
  }, [client, channelId, setActiveChannel, setActiveChatChannelId]);

  useEffect(() => {
    if (!client || !userId || !channelId) return;

    const unsub = client.on("message.new", (event) => {
      const msg = event.message;
      const senderId = msg?.user?.id;
      if (!msg?.id || !senderId || senderId !== userId) return;
      const eventChannelId = event.cid?.includes(":")
        ? event.cid.split(":")[1]
        : event.cid;
      if (eventChannelId && eventChannelId !== channelId) return;

      postNotifyChatMessage({
        messageId: msg.id,
        channelId,
        senderId,
        text: messagePreview(msg.text),
        senderName: msg.user?.name,
      });
    });

    return () => {
      unsub.unsubscribe();
    };
  }, [client, userId, channelId]);

  const channelProps = useMemo(
    () =>
      isGroup
        ? { MessageSystem: GroupSystemMessage }
        : {},
    [isGroup],
  );

  return (
    <div className="flex h-full min-h-0 w-full flex-col">
      <ChannelCallToolbar channelId={channelId} />
      <div className="broadcast-chat-channel min-h-0 flex-1 [&_.str-chat]:h-full [&_.str-chat__channel]:!flex [&_.str-chat__channel]:!h-full [&_.str-chat__channel]:!min-h-0 [&_.str-chat__channel]:!w-full">
        <Channel {...channelProps}>
          <Window>
            <MessageList />
            <MessageComposer />
          </Window>
          <Thread />
        </Channel>
      </div>
    </div>
  );
}
