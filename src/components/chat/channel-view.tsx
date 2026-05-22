"use client";

import { useEffect } from "react";
import { useChatContext } from "stream-chat-react";
import {
  Channel,
  MessageComposer,
  MessageList,
  Thread,
  Window,
} from "stream-chat-react";
import { ChannelCallToolbar } from "@/components/chat/channel-call-toolbar";
import { useUiStore } from "@/stores/uiStore";

export function ChannelView({ channelId }: { channelId: string }) {
  const { client, setActiveChannel } = useChatContext();
  const setActiveChatChannelId = useUiStore((s) => s.setActiveChatChannelId);

  useEffect(() => {
    if (!client || !channelId) return;
    const channel = client.channel("messaging", channelId);
    void channel.watch().then(() => {
      setActiveChannel(channel);
      setActiveChatChannelId(channelId);
    });
    return () => {
      setActiveChannel(undefined);
    };
  }, [client, channelId, setActiveChannel, setActiveChatChannelId]);

  return (
    <div className="flex h-full min-h-0 w-full flex-col">
      <ChannelCallToolbar channelId={channelId} />
      <div className="broadcast-chat-channel min-h-0 flex-1 [&_.str-chat]:h-full [&_.str-chat__channel]:!flex [&_.str-chat__channel]:!h-full [&_.str-chat__channel]:!min-h-0 [&_.str-chat__channel]:!w-full">
        <Channel>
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
