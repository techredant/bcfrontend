import { API_PUBLIC_URL } from "@/constants/api";

const DEFAULT_UPLOAD_FOLDER = "broadcast/uploads";
const AVATAR_UPLOAD_FOLDER = "broadcast/avatars";

export function isLocalImagePreview(src: string): boolean {
  return src.startsWith("blob:") || src.startsWith("data:");
}

function isVideoFile(file: File): boolean {
  return file.type.startsWith("video/");
}

function isBrowserFile(file: File | Blob): file is File {
  return typeof File !== "undefined" && file instanceof File;
}

function uploadResourceType(file: File): "image" | "video" {
  return isVideoFile(file) ? "video" : "image";
}

async function uploadViaServer(
  file: Blob,
  fileName: string,
  folder: string,
): Promise<string | null> {
  const form = new FormData();
  form.append("file", file, fileName);
  form.append("folder", folder);

  try {
    const uploadRes = await fetch(`${API_PUBLIC_URL}/api/media/upload`, {
      method: "POST",
      body: form,
    });

    if (!uploadRes.ok) {
      let detail = "";
      try {
        detail = (await uploadRes.text()).slice(0, 240);
      } catch {
        // ignore
      }
      console.error(
        `[web mediaUpload] upload failed: HTTP ${uploadRes.status}${detail ? ` — ${detail}` : ""}`,
      );
      return null;
    }

    const data = (await uploadRes.json()) as { url?: string };
    return data.url ?? null;
  } catch (err) {
    console.error("[web mediaUpload] upload error:", err);
    return null;
  }
}

export async function uploadMediaFile(
  file: File | Blob,
  options: { folder?: string; fileName?: string; resourceType?: "image" | "video" } = {},
): Promise<string | null> {
  const folder = options.folder ?? DEFAULT_UPLOAD_FOLDER;
  const fileName =
    options.fileName ??
    (isBrowserFile(file) && file.name
      ? file.name
      : options.resourceType === "video"
        ? "upload.mp4"
        : "upload.jpg");

  return uploadViaServer(file, fileName, folder);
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
    throw new Error("Could not upload media. Try again.");
  }

  return urls;
}
