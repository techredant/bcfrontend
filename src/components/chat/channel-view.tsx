"use client";

import { useEffect } from "react";
import { useChatContext } from "stream-chat-react";
import {
  Channel,
  ChannelHeader,
  MessageComposer,
  MessageList,
  Thread,
  Window,
} from "stream-chat-react";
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
    <Channel>
      <Window>
        <ChannelHeader />
        <MessageList />
        <MessageComposer />
      </Window>
      <Thread />
    </Channel>
  );
}
