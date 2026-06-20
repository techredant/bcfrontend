import { stripNickPrefix } from "@/lib/utils";
import type { AppUser } from "@/types/user";
import type { PostMention } from "@/types/post";

const MENTION_QUERY_REGEX = /(?:^|\s)@([A-Za-z0-9_]*)$/;
const MENTION_HANDLE_REGEX = /@+([A-Za-z0-9_]+)/g;

export function extractMentionQuery(text: string): string | null {
  const match = text.match(MENTION_QUERY_REGEX);
  return match ? match[1] : null;
}

export function hasActiveMentionQuery(text: string): boolean {
  return extractMentionQuery(text) !== null;
}

export function filterMentionCandidates(
  members: AppUser[],
  query: string | null | undefined,
  limit = 50,
): AppUser[] {
  const lower = query?.toLowerCase() ?? "";
  return members
    .filter((member) => member.clerkId)
    .filter((member) => {
      const nick = stripNickPrefix(member.nickName).toLowerCase();
      const first = member.firstName?.toLowerCase() ?? "";
      const last = member.lastName?.toLowerCase() ?? "";
      if (!lower) return true;
      return (
        nick.startsWith(lower) ||
        first.startsWith(lower) ||
        last.startsWith(lower) ||
        nick.includes(lower) ||
        first.includes(lower) ||
        last.includes(lower)
      );
    })
    .slice(0, limit);
}

export function applyMentionSelection(text: string, nickName: string): string | null {
  const match = text.match(MENTION_QUERY_REGEX);
  if (!match || match.index === undefined) return null;
  const before = text.slice(0, match.index);
  return `${before}@${stripNickPrefix(nickName)} `;
}

export function insertMention(text: string, nickName: string): string {
  const fromQuery = applyMentionSelection(text, nickName);
  if (fromQuery) return fromQuery;
  const handle = stripNickPrefix(nickName);
  if (!handle) return text;
  const separator = text.length === 0 || /\s$/.test(text) ? "" : " ";
  return `${text}${separator}@${handle} `;
}

export function parseMentionsFromCaption(
  caption: string,
  members: AppUser[],
): PostMention[] {
  const handles = [
    ...new Set(
      [...caption.matchAll(MENTION_HANDLE_REGEX)].map((m) =>
        stripNickPrefix(m[1]).toLowerCase(),
      ),
    ),
  ];
  if (handles.length === 0) return [];

  const byNick = new Map(
    members
      .filter((m) => m.clerkId)
      .map((m) => [stripNickPrefix(m.nickName).toLowerCase(), m]),
  );

  return handles
    .map((handle) => {
      const member = byNick.get(handle);
      if (!member?.clerkId) return null;
      return {
        userId: member.clerkId,
        nickName: stripNickPrefix(member.nickName),
      };
    })
    .filter((m): m is PostMention => m !== null);
}

export function mentionNetworkUsers(
  followers: AppUser[],
  following: AppUser[],
): AppUser[] {
  const seen = new Set<string>();
  return [...followers, ...following].filter((user) => {
    if (!user.clerkId || seen.has(user.clerkId)) return false;
    seen.add(user.clerkId);
    return true;
  });
}

export function memberDisplayName(user: AppUser): string {
  const full = `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim();
  return full || user.companyName?.trim() || "Member";
}
