import { API_PUBLIC_URL } from "@/constants/api";
import { buildApiHeaders } from "@/lib/api-headers";
import { getStoredToken } from "@/lib/auth-storage";
import { resolveMediaUrl } from "@/lib/media-utils";

const DEFAULT_UPLOAD_FOLDER = "broadcast/uploads";
const AVATAR_UPLOAD_FOLDER = "broadcast/avatars";
const PRESIGN_BATCH_MAX = 6;
const UPLOAD_RETRY_ATTEMPTS = 2;
const UPLOAD_RETRY_DELAY_MS = 700;

export class MediaUploadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MediaUploadError";
  }
}

/** One upload at a time — matches Kotlin FeedViewModel sequential media uploads. */
let uploadChain: Promise<void> = Promise.resolve();

function runSerialUpload<T>(task: () => Promise<T>): Promise<T> {
  const run = uploadChain.then(task, task);
  uploadChain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function isRetryableUploadError(err: unknown): boolean {
  if (err instanceof TypeError) return true;
  if (err instanceof MediaUploadError) {
    const msg = err.message.toLowerCase();
    return (
      msg.includes("429") ||
      msg.includes("502") ||
      msg.includes("503") ||
      msg.includes("504") ||
      msg.includes("network") ||
      msg.includes("fetch")
    );
  }
  return false;
}

async function withUploadRetry<T>(task: () => Promise<T>): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= UPLOAD_RETRY_ATTEMPTS; attempt++) {
    try {
      return await task();
    } catch (err) {
      lastError = err;
      if (attempt < UPLOAD_RETRY_ATTEMPTS && isRetryableUploadError(err)) {
        await sleep(UPLOAD_RETRY_DELAY_MS * (attempt + 1));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

export function isLocalImagePreview(src: string): boolean {
  return src.startsWith("blob:") || src.startsWith("data:");
}

function isVideoFile(file: File | Blob): boolean {
  return file.type.startsWith("video/");
}

function isBrowserFile(file: File | Blob): file is File {
  return typeof File !== "undefined" && file instanceof File;
}

function uploadResourceType(file: File): "image" | "video" {
  return isVideoFile(file) ? "video" : "image";
}

function extForContentType(contentType: string): string {
  const mime = contentType.toLowerCase();
  if (mime === "image/webp") return "webp";
  if (mime === "image/png") return "png";
  if (mime === "image/gif") return "gif";
  if (mime === "video/quicktime") return "mov";
  if (mime === "video/webm") return "webm";
  if (mime.startsWith("video/")) return "mp4";
  return "jpg";
}

type PresignFile = {
  contentType: string;
  variant?: string;
  ext?: string;
};

type PresignItem = {
  uploadUrl: string;
  publicUrl: string;
  contentType: string;
  variant: string;
};

type PresignResponse = {
  items: PresignItem[];
  url?: string;
};

async function requestPresign(
  folder: string,
  files: PresignFile[],
  token: string,
): Promise<PresignResponse | null> {
  const res = await fetch(`${API_PUBLIC_URL}/api/media/presign`, {
    method: "POST",
    headers: buildApiHeaders(token, { "Content-Type": "application/json" }),
    body: JSON.stringify({ folder, files }),
  });

  if (res.status === 503) return null;

  if (!res.ok) {
    const detail = (await res.text().catch(() => "")).slice(0, 240);
    throw new MediaUploadError(
      detail || `Could not prepare upload (HTTP ${res.status})`,
    );
  }

  return (await res.json()) as PresignResponse;
}

async function putToS3(
  uploadUrl: string,
  file: Blob,
  contentType: string,
): Promise<void> {
  const res = await fetch(uploadUrl, {
    method: "PUT",
    body: file,
    headers: { "Content-Type": contentType },
  });

  if (!res.ok) {
    const detail = (await res.text().catch(() => "")).slice(0, 240);
    throw new MediaUploadError(
      detail || `Storage upload failed (HTTP ${res.status})`,
    );
  }
}

async function uploadViaS3(
  file: Blob,
  folder: string,
  token: string,
): Promise<string | null> {
  const contentType = file.type || "application/octet-stream";
  const ext = extForContentType(contentType);

  const presign = await requestPresign(
    folder,
    [{ contentType, variant: "original", ext }],
    token,
  );
  if (!presign?.items?.length) return null;

  const original =
    presign.items.find((item) => item.variant === "original") ??
    presign.items[0];

  await putToS3(original.uploadUrl, file, original.contentType);
  return resolveMediaUrl(original.publicUrl) ?? original.publicUrl;
}

async function uploadViaServer(
  file: Blob,
  fileName: string,
  folder: string,
  token: string,
): Promise<string | null> {
  const form = new FormData();
  form.append("file", file, fileName);
  form.append("folder", folder);

  const uploadRes = await fetch(`${API_PUBLIC_URL}/api/media/upload`, {
    method: "POST",
    headers: buildApiHeaders(token),
    body: form,
  });

  if (!uploadRes.ok) {
    const detail = (await uploadRes.text().catch(() => "")).slice(0, 240);
    console.error(
      `[web mediaUpload] server upload failed: HTTP ${uploadRes.status}${detail ? ` — ${detail}` : ""}`,
    );
    throw new MediaUploadError(
      detail || `Upload failed (HTTP ${uploadRes.status})`,
    );
  }

  const data = (await uploadRes.json()) as { url?: string };
  const url = data.url ?? null;
  return url ? resolveMediaUrl(url) ?? url : null;
}

async function uploadMediaFileOnce(
  file: File | Blob,
  options: {
    folder?: string;
    fileName?: string;
    resourceType?: "image" | "video";
    token: string;
  },
): Promise<string> {
  const folder = options.folder ?? DEFAULT_UPLOAD_FOLDER;
  const fileName =
    options.fileName ??
    (isBrowserFile(file) && file.name
      ? file.name
      : options.resourceType === "video"
        ? "upload.mp4"
        : "upload.jpg");

  let serverError: MediaUploadError | null = null;
  let presignError: MediaUploadError | null = null;

  try {
    const serverUrl = await withUploadRetry(() =>
      uploadViaServer(file, fileName, folder, options.token),
    );
    if (serverUrl) return serverUrl;
  } catch (err) {
    if (err instanceof MediaUploadError) {
      serverError = err;
      console.warn("[web mediaUpload] server upload failed:", err.message);
    } else {
      throw err instanceof Error
        ? err
        : new MediaUploadError("Could not upload media. Check your connection and try again.");
    }
  }

  try {
    const s3Url = await withUploadRetry(() =>
      uploadViaS3(file, folder, options.token),
    );
    if (s3Url) return s3Url;
  } catch (err) {
    if (err instanceof MediaUploadError) {
      presignError = err;
      console.warn("[web mediaUpload] presigned S3 failed:", err.message);
    } else {
      throw err instanceof Error
        ? err
        : new MediaUploadError("Could not upload media. Check your connection and try again.");
    }
  }

  throw (
    serverError ??
    presignError ??
    new MediaUploadError("Could not upload media. Check your connection and try again.")
  );
}

export async function uploadMediaFile(
  file: File | Blob,
  options: {
    folder?: string;
    fileName?: string;
    resourceType?: "image" | "video";
    token?: string | null;
  } = {},
): Promise<string | null> {
  const token = options.token ?? getStoredToken();
  if (!token) {
    throw new MediaUploadError("Sign in to upload media.");
  }

  return runSerialUpload(() =>
    uploadMediaFileOnce(file, { ...options, token }),
  );
}

export async function uploadProfileImage(
  file: File | string,
): Promise<string | null> {
  try {
    let blob: Blob;
    let fileName = "profile.jpg";

    if (typeof file === "string") {
      if (!isLocalImagePreview(file)) return file;
      const res = await fetch(file);
      blob = await res.blob();
      fileName =
        blob.type === "image/png"
          ? "profile.png"
          : blob.type === "image/webp"
            ? "profile.webp"
            : "profile.jpg";
    } else {
      blob = file;
      fileName = file.name || fileName;
    }

    return uploadMediaFile(blob, {
      folder: AVATAR_UPLOAD_FOLDER,
      fileName,
      resourceType: "image",
    });
  } catch (err) {
    console.error("Profile image upload error:", err);
    if (err instanceof MediaUploadError) throw err;
    return null;
  }
}

export type ListingMediaItem = {
  uri: string;
  type: "image" | "video";
  file?: File;
};

function isRemoteMediaUrl(uri: string): boolean {
  return uri.startsWith("http://") || uri.startsWith("https://");
}

export async function uploadListingMediaFile(
  file: File,
): Promise<string | null> {
  return uploadMediaFile(file, {
    folder: DEFAULT_UPLOAD_FOLDER,
    fileName: file.name || (isVideoFile(file) ? "listing.mp4" : "listing.jpg"),
    resourceType: uploadResourceType(file),
  });
}

/** Upload new files; pass through existing remote URLs unchanged. */
export async function uploadListingMediaItems(
  items: ListingMediaItem[],
): Promise<string[]> {
  const urls: string[] = [];

  for (const item of items) {
    if (isRemoteMediaUrl(item.uri)) {
      urls.push(item.uri);
      continue;
    }

    let file = item.file;
    if (!file && item.uri.startsWith("blob:")) {
      const res = await fetch(item.uri);
      const blob = await res.blob();
      const ext = item.type === "video" ? "mp4" : "jpg";
      file = new File([blob], `listing.${ext}`, {
        type: blob.type || (item.type === "video" ? "video/mp4" : "image/jpeg"),
      });
    }

    if (!file) continue;

    const url = await uploadListingMediaFile(file);
    if (url) urls.push(url);
  }

  if (urls.length === 0) {
    throw new MediaUploadError("Could not upload media. Try again.");
  }

  return urls;
}

export { PRESIGN_BATCH_MAX };
