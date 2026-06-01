import { API_PUBLIC_URL } from "@/constants/api";

export function isVideoMedia(uri: string): boolean {
  if (!uri) return false;
  const path = uri.split("?")[0].toLowerCase();
  return (
    path.endsWith(".mp4") ||
    path.endsWith(".mov") ||
    path.endsWith(".webm") ||
    path.endsWith(".m4v") ||
    path.endsWith(".mkv") ||
    path.includes("/video/")
  );
}

export function isAudioMedia(uri: string): boolean {
  if (!uri) return false;
  const path = uri.split("?")[0].toLowerCase();
  return (
    path.endsWith(".mp3") ||
    path.endsWith(".wav") ||
    path.endsWith(".m4a") ||
    path.endsWith(".aac") ||
    path.endsWith(".ogg") ||
    path.endsWith(".flac") ||
    path.includes("/audio/")
  );
}

export type MediaKind = "image" | "video" | "audio";

export function getMediaKind(uri: string): MediaKind {
  if (isVideoMedia(uri)) return "video";
  if (isAudioMedia(uri)) return "audio";
  return "image";
}

export function resolveMediaUrl(uri: string | undefined | null): string | null {
  if (!uri || typeof uri !== "string") return null;
  const trimmed = uri.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith("/")) {
    return `${API_PUBLIC_URL}${trimmed}`;
  }

  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }

  if (trimmed.includes("/api/media/")) {
    const path = trimmed.match(/\/api\/media\/[^?\s#]+/)?.[0];
    if (path) return `${API_PUBLIC_URL}${path}`;
  }

  return trimmed;
}

export function resolveMediaUrls(
  uris: string[] | undefined | null,
): string[] {
  if (!Array.isArray(uris)) return [];
  return uris
    .map((u) => resolveMediaUrl(u))
    .filter((u): u is string => Boolean(u));
}
