import { apiPost } from "@/lib/api";
import { preferredLanguageTag } from "@/lib/preferences";

export type PostTranslation = {
  translated: boolean;
  text: string;
  sourceName: string | null;
};

const cache = new Map<string, PostTranslation>();

export function viewerLanguageTag(): string {
  const saved = preferredLanguageTag();
  if (saved) return saved;
  if (typeof navigator === "undefined") return "en";
  return navigator.language || "en";
}

export async function translatePostText(
  text: string,
  target: string,
): Promise<PostTranslation> {
  const original = text.trim();
  if (!original) return { translated: false, text, sourceName: null };
  const key = `${target}\u0000${original}`;
  const hit = cache.get(key);
  if (hit) return hit.translated ? hit : { translated: false, text, sourceName: null };
  try {
    const data = await apiPost<PostTranslation>("/api/translate", {
      text: original,
      target,
    });
    const result: PostTranslation =
      data?.translated && data.text && data.text.trim() !== original && data.sourceName
        ? { translated: true, text: data.text, sourceName: data.sourceName }
        : { translated: false, text, sourceName: null };
    if (cache.size > 400) cache.clear();
    cache.set(key, result);
    return result;
  } catch {
    return { translated: false, text, sourceName: null };
  }
}
