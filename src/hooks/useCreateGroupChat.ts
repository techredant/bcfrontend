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
import { uploadProfileImage } from "@/lib/media-upload";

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
    groupImageUri?: string | null,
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

      let imageUrl: string | undefined;
      if (groupImageUri) {
        const uploaded = await uploadProfileImage(groupImageUri);
        if (!uploaded) {
          toast.error("Could not upload the group photo. Try again.");
          return;
        }
        imageUrl = uploaded;
      }

      const channelId = generateGroupChannelId(userId);
      const members = [userId, ...memberIds];

      const channelData: Record<string, unknown> = {
        members,
        name,
        is_group: true,
        created_by_id: userId,
      };
      if (imageUrl) channelData.image = imageUrl;

      const channel = client.channel("messaging", channelId, channelData);

      await channel.create();
      await channel.watch();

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
