import type { Post } from "@/types/post";

export type AiModerationStatus =
  | "approved"
  | "pending"
  | "processing"
  | "review"
  | "failed"
  | "blocked"
  | "limited"
  | "age_restricted"
  | "";

const AUTHOR_ONLY = new Set([
  "pending",
  "processing",
  "review",
  "failed",
  "blocked",
]);

const PUBLIC = new Set(["approved", "limited", "age_restricted", ""]);

export function postModerationStatus(post: Post): AiModerationStatus {
  const raw = post.moderation;
  if (raw && typeof raw === "object" && "status" in raw) {
    return String((raw as { status?: string }).status || "")
      .toLowerCase()
      .trim() as AiModerationStatus;
  }
  return "";
}

export function isPostVisibleToViewer(
  post: Post,
  viewerId?: string | null,
): boolean {
  const status = postModerationStatus(post);
  if (PUBLIC.has(status)) return true;
  if (!AUTHOR_ONLY.has(status)) return true;
  const authorId = String(post.userId || post.user?.clerkId || "");
  return Boolean(viewerId && authorId && authorId === String(viewerId));
}

export function creatorModerationBanner(
  post: Post,
  viewerId?: string | null,
): { title: string; body: string; blocked: boolean } | null {
  const authorId = String(post.userId || post.user?.clerkId || "");
  if (!viewerId || !authorId || authorId !== String(viewerId)) return null;
  const status = postModerationStatus(post);
  if (status === "review" || status === "failed") {
    return {
      title: "Under review",
      body: "Only you can see this while it's under review.",
      blocked: false,
    };
  }
  if (status === "blocked") {
    return {
      title: "Post removed",
      body: "This post was removed for not meeting our Community Guidelines.",
      blocked: true,
    };
  }
  return null;
}

/** Keep creator pending/review posts when a refresh omits them. */
export function mergeFeedPreservingOwnModeration(
  incoming: Post[],
  existing: Post[],
  viewerId?: string | null,
): Post[] {
  const list = Array.isArray(incoming) ? incoming : [];
  if (!viewerId) return list;
  const incomingIds = new Set(list.map((p) => p._id).filter(Boolean));
  const keep = existing.filter((p) => {
    if (!p._id || incomingIds.has(p._id)) return false;
    if (String(p.userId || p.user?.clerkId || "") !== String(viewerId)) {
      return false;
    }
    return AUTHOR_ONLY.has(postModerationStatus(p));
  });
  if (!keep.length) return list;
  const merged = [...keep, ...list];
  const seen = new Set<string>();
  return merged.filter((p) => {
    if (!p._id || seen.has(p._id)) return false;
    seen.add(p._id);
    return true;
  });
}
