import type { StreamChat } from "stream-chat";
import {
  buildStreamDisplayName,
  type StreamChatTarget,
  upsertStreamUser,
} from "@/lib/stream";
import { streamChannelPath } from "@/lib/notification-routing";

export type StatusForChat = {
  _id?: string;
  userId?: string;
  caption?: string;
  media?: string[];
};

function isVideoMedia(url: string): boolean {
  return /\.(mp4|webm|mov)(\?|$)/i.test(url) || url.includes("/video/upload/");
}

export function buildStatusStoryStreamMessage(
  status: StatusForChat | null | undefined,
  userText: string,
) {
  const trimmed = userText.trim();
  const caption = (status?.caption ?? "").trim();
  const mediaUrl = status?.media?.[0] ?? null;
  const video = mediaUrl ? isVideoMedia(mediaUrl) : false;

  let text = trimmed;
  if (trimmed && caption) {
    text = `${trimmed}\n\n— ${caption}`;
  } else if (!text && caption) {
    text = caption;
  } else if (!text) {
    text = "Replied to your story";
  }

  const attachments: Record<string, unknown>[] = [];
  if (mediaUrl) {
    if (video) {
      attachments.push({
        type: "video",
        asset_url: mediaUrl,
        title: caption || "Story",
      });
    } else {
      attachments.push({
        type: "image",
        image_url: mediaUrl,
        thumb_url: mediaUrl,
        title: caption || "Story",
        fallback: caption || "Story",
      });
    }
  }

  return {
    text,
    ...(attachments.length > 0 ? { attachments } : {}),
    custom: {
      storyReply: true,
      statusId: status?._id,
      statusUserId: status?.userId,
      storyCaption: caption || undefined,
      storyMediaUrl: mediaUrl || undefined,
    },
  };
}

export async function sendStoryReplyToChat(
  client: StreamChat,
  myId: string,
  target: StreamChatTarget,
  status: StatusForChat | null | undefined,
  messageText: string,
): Promise<string> {
  const targetId = target.clerkId;
  const body = messageText.trim();
  if (!targetId || !body || targetId === myId) {
    throw new Error("Invalid story reply target");
  }

  const displayName = buildStreamDisplayName(target);
  await upsertStreamUser({
    userId: targetId,
    name: displayName,
    image: target.image ?? undefined,
  });

  try {
    await client.queryUsers({ id: { $in: [targetId] } });
  } catch {
    /* non-fatal */
  }

  const channel = client.channel("messaging", {
    members: [myId, targetId],
  });
  await channel.watch();
  await channel.sendMessage(buildStatusStoryStreamMessage(status, body));

  const channelId = channel.id ?? channel.cid?.split(":").pop();
  if (!channelId) {
    throw new Error("Channel id missing after watch");
  }

  return streamChannelPath(channelId);
}

export function statusViewerPath(
  userId: string,
  options?: { allUserIds?: string[]; userIndex?: number },
): string {
  const params = new URLSearchParams({ user: userId });
  if (options?.allUserIds?.length && options.userIndex !== undefined) {
    params.set("userList", encodeURIComponent(JSON.stringify(options.allUserIds)));
    params.set("userIndex", String(options.userIndex));
  }
  return `/status/view?${params.toString()}`;
}
