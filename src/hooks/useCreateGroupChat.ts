"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { StreamChat } from "stream-chat";
import {
  buildStreamDisplayName,
  type StreamChatTarget,
  upsertStreamUser,
} from "@/lib/stream";
import { generateGroupChannelId } from "@/lib/group-chat";
import { announceMembersJoined } from "@/lib/group-actions";

type UseCreateGroupChatParams = {
  client: StreamChat;
  userId: string;
  setCreating: (value: boolean) => void;
};

export function useCreateGroupChat({
  client,
  userId,
  setCreating,
}: UseCreateGroupChatParams) {
  const router = useRouter();

  const handleCreateGroup = async (
    groupName: string,
    selected: StreamChatTarget[],
  ) => {
    const name = groupName.trim();
    if (!name) {
      toast.error("Enter a name for your group.");
      return;
    }

    const memberIds = [
      ...new Set(
        selected.map((u) => u.clerkId).filter((id) => id && id !== userId),
      ),
    ];

    if (memberIds.length < 2) {
      toast.error("Select at least two people to start a group chat.");
      return;
    }

    setCreating(true);

    try {
      await Promise.all(
        selected.map((target) =>
          upsertStreamUser({
            userId: target.clerkId,
            name: buildStreamDisplayName(target),
            image: target.image ?? undefined,
          }),
        ),
      );

      const channelId = generateGroupChannelId(userId);
      const members = [userId, ...memberIds];

      const channel = client.channel("messaging", channelId, {
        members,
        name,
        is_group: true,
        created_by_id: userId,
      } as Record<string, unknown>);

      await channel.create();
      await channel.addModerators([userId]);
      await channel.watch();

      const creatorName =
        client.user?.name && !client.user.name.startsWith("user_")
          ? client.user.name
          : "You";
      const joinedNames = selected
        .filter((u) => u.clerkId !== userId)
        .map((u) => buildStreamDisplayName(u));
      await announceMembersJoined(channel, creatorName, joinedNames);

      router.push(`/messages/${encodeURIComponent(channel.id!)}`);
    } catch (error) {
      console.error("Error creating group chat:", error);
      toast.error("Could not create group. Please try again.");
    } finally {
      setCreating(false);
    }
  };

  return { handleCreateGroup };
}
