import { API_PUBLIC_URL } from "@/constants/api";

export function isLocalImagePreview(src: string): boolean {
  return src.startsWith("blob:") || src.startsWith("data:");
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

    const form = new FormData();
    form.append("file", blob, fileName);

    const uploadRes = await fetch(`${API_PUBLIC_URL}/api/media/upload`, {
      method: "POST",
      body: form,
    });

    if (!uploadRes.ok) {
      console.error("Profile image upload failed:", uploadRes.status);
      return null;
    }

    const data = (await uploadRes.json()) as { url?: string };
    return data.url ?? null;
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

function isVideoFile(file: File): boolean {
  return file.type.startsWith("video/");
}

export async function uploadListingMediaFile(
  file: File,
): Promise<string | null> {
  const form = new FormData();
  form.append("file", file, file.name || (isVideoFile(file) ? "listing.mp4" : "listing.jpg"));

  try {
    const uploadRes = await fetch(`${API_PUBLIC_URL}/api/media/upload`, {
      method: "POST",
      body: form,
    });
    if (!uploadRes.ok) return null;
    const data = (await uploadRes.json()) as { url?: string };
    return data.url ?? null;
  } catch {
    return null;
  }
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
