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

export function resolveCallId(raw: string) {
  return raw.includes(":") ? raw.split(":").pop()! : raw;
}
