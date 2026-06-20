import type { Post } from "@/types/post";

function coerceMedia(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .map((item) => {
        if (typeof item === "string") return item.trim();
        if (item && typeof item === "object" && "url" in item) {
          const url = (item as { url?: unknown }).url;
          return typeof url === "string" ? url.trim() : "";
        }
        return "";
      })
      .filter(Boolean);
  }
  if (typeof value === "string" && value.trim()) {
    return [value.trim()];
  }
  return [];
}

export function normalizePost(raw: Post): Post {
  return {
    ...raw,
    _id: String(raw._id),
    media: coerceMedia(raw.media),
  };
}

export function normalizePosts(raw: Post[] | null | undefined): Post[] {
  if (!Array.isArray(raw)) return [];
  return raw.map(normalizePost);
}
