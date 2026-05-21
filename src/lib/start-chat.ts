import type { StreamChat } from "stream-chat";
import {
  buildStreamDisplayName,
  type StreamChatTarget,
  upsertStreamUser,
} from "@/lib/stream";

export async function startDirectChat(
  client: StreamChat,
  myId: string,
  target: StreamChatTarget,
): Promise<string> {
  const targetId = target.clerkId;

  if (!targetId || targetId === myId) {
    throw new Error("Invalid chat target");
  }

  const displayName = buildStreamDisplayName(target);

  await upsertStreamUser({
    userId: targetId,
    name: displayName,
    image: target.image,
  });

  try {
    await client.queryUsers({ filter: { id: { $in: [targetId] } } });
  } catch {
    /* non-fatal */
  }

  const channel = client.channel("messaging", {
    members: [myId, targetId],
  });

  await channel.watch();

  const channelId = channel.id ?? channel.cid?.split(":").pop();
  if (!channelId) {
    throw new Error("Channel id missing after watch");
  }

  return channelId;
}
