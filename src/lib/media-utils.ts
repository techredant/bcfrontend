import { MEDIA_CDN_URL } from "@/constants/api";

const VARIANT_PATTERN = /\/(original|preview|poster)\.[a-z0-9]+$/i;

const LOCAL_HOST_PATTERN =
  /^(https?:\/\/)?(localhost|127\.0\.0\.1)(:\d+)?/i;

function resolveCdnRelativePath(path: string): string {
  return `${MEDIA_CDN_URL}/${path.replace(/^\/+/, "")}`;
}

/** Route legacy GridFS URLs through the Next.js proxy (img tags cannot send Vercel bypass). */
function rewriteApiMediaForBrowser(url: string): string {
  const match = url.match(/\/api\/media\/([^?\s#]+)/i);
  if (!match) return url;
  return `/api/media/${match[1]}`;
}

/** Rewrite direct S3 object URLs to CloudFront (bucket is private). */
function rewriteS3ToCdn(url: string): string {
  const match = url.match(
    /^https?:\/\/[^.]+\.s3(?:[.-][a-z0-9-]+)?\.amazonaws\.com\/(.+)$/i,
  );
  if (match) return `${MEDIA_CDN_URL}/${match[1]}`;
  return url;
}

export function isVideoMedia(uri: string): boolean {
  if (!uri) return false;
  const path = uri.split("?")[0].toLowerCase();
  return (
    path.endsWith(".mp4") ||
    path.endsWith(".mov") ||
    path.endsWith(".webm") ||
    path.endsWith(".m4v") ||
    path.endsWith(".mkv") ||
    path.includes("/original.mp4") ||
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

export function isFlatApiMediaUrl(resolved: string): boolean {
  return resolved.includes("/api/media/");
}

export function resolveMediaUrl(uri: string | undefined | null): string | null {
  if (!uri || typeof uri !== "string") return null;
  let trimmed = uri.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith("/api/media/")) {
    return rewriteApiMediaForBrowser(trimmed);
  }

  if (trimmed.startsWith("/") && !trimmed.startsWith("/api/")) {
    return resolveCdnRelativePath(trimmed);
  }

  if (
    !trimmed.startsWith("http://") &&
    !trimmed.startsWith("https://") &&
    trimmed.startsWith("broadcast/")
  ) {
    return resolveCdnRelativePath(trimmed);
  }

  if (LOCAL_HOST_PATTERN.test(trimmed)) {
    const path = trimmed.match(/\/api\/media\/[^?\s#]+/)?.[0];
    if (path) return rewriteApiMediaForBrowser(path);
  }

  if (trimmed.startsWith("http://")) {
    try {
      const parsed = new URL(trimmed);
      const host = parsed.hostname.toLowerCase();
      const isOurApi =
        host.includes("cast-api") ||
        host.includes("vercel.app") ||
        LOCAL_HOST_PATTERN.test(host);
      if (isOurApi) {
        trimmed = trimmed.replace(/^http:\/\//i, "https://");
      }
    } catch {
      trimmed = trimmed.replace(/^http:\/\//i, "https://");
    }
  }

  if (trimmed.startsWith("https://") || trimmed.startsWith("http://")) {
    const cdn = rewriteS3ToCdn(trimmed);
    if (cdn.includes("/api/media/")) return rewriteApiMediaForBrowser(cdn);
    return cdn;
  }

  if (trimmed.includes("/api/media/")) {
    const path = trimmed.match(/\/api\/media\/[^?\s#]+/)?.[0];
    if (path) return rewriteApiMediaForBrowser(path);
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

/** Low-res preview for feed tiles (falls back to original on error). */
export function previewMediaUrl(
  originalUrl: string | null | undefined,
): string | null {
  const resolved = resolveMediaUrl(originalUrl);
  if (!resolved || isFlatApiMediaUrl(resolved)) return null;
  if (!VARIANT_PATTERN.test(resolved)) return null;
  return resolved.replace(VARIANT_PATTERN, "/preview.webp");
}

/** Video poster frame (uploaded alongside original.mp4). */
export function posterMediaUrl(
  originalUrl: string | null | undefined,
): string | null {
  const resolved = resolveMediaUrl(originalUrl);
  if (!resolved || isFlatApiMediaUrl(resolved)) return null;
  if (!VARIANT_PATTERN.test(resolved)) return null;
  return resolved.replace(VARIANT_PATTERN, "/poster.jpg");
}

/** Full-resolution URL for viewer / compose preview. */
export function viewerMediaUrl(originalUrl: string): string {
  return resolveMediaUrl(originalUrl) ?? originalUrl;
}

/** Preferred URL for feed grid (preview or poster when available). */
export function feedDisplayUrl(originalUrl: string, isVideo: boolean): string {
  const resolved = resolveMediaUrl(originalUrl) ?? originalUrl;
  if (isVideo) return posterMediaUrl(resolved) ?? resolved;
  return previewMediaUrl(resolved) ?? resolved;
}
