import type { Channel } from "stream-chat";

export function displayNameFromChatUser(
  user?: { id?: string; name?: string } | null,
): string {
  if (!user) return "User";
  const name = user.name?.trim();
  if (name && name !== user.id) return name;
  return "User";
}

export function buildCallMemberDisplayNames(
  channel: Channel,
  myId: string,
): Record<string, string> {
  const map: Record<string, string> = {};
  for (const member of Object.values(channel.state.members)) {
    const id = member.user_id;
    if (!id) continue;
    map[id] = displayNameFromChatUser(member.user);
  }
  if (myId && !map[myId]) {
    map[myId] = "You";
  }
  return map;
}

export function getRemoteChatMember(channel: Channel, myId: string) {
  return Object.values(channel.state.members).find(
    (m) => m.user_id && m.user_id !== myId,
  );
}

/** Decode route param / cid fragment to a messaging channel id. */
export function messagingChannelIdFromRoute(raw: string) {
  const decoded = decodeURIComponent(raw);
  const id = decoded.includes(":") ? decoded.split(":").pop()! : decoded;
  // Video routes use a stripped id; member DMs need the leading `!` for Stream Chat.
  if (id.startsWith("members-") && !id.startsWith("!")) {
    return `!${id}`;
  }
  return id;
}

/** @deprecated Use messagingChannelIdFromRoute + streamVideoCallId */
export function resolveCallId(raw: string) {
  return messagingChannelIdFromRoute(raw);
}

/**
 * Stream Video call ids must be URL-safe. Member DM channels use `!members-…`
 * which breaks coordinator POST paths if passed verbatim.
 */
export function streamVideoCallId(channelId: string) {
  const id = channelId.startsWith("!") ? channelId.slice(1) : channelId;
  return id.replace(/[^a-zA-Z0-9_-]/g, "_");
}

export function messagingChannelCid(channelId: string) {
  return channelId.includes(":") ? channelId : `messaging:${channelId}`;
}
