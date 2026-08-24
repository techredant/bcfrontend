import { apiPost } from "@/lib/api";

export type MediaModerationCheckResult = {
  mediaId?: string;
  mediaUrl?: string;
  status?: string;
  blocked?: boolean;
  approved?: boolean;
  userMessage?: string;
};

const GUIDELINES_BLOCK =
  "This content can't be posted because it doesn't meet our Community Guidelines.";

/**
 * Pre-send media check. Soft-allows non-blocked results (create still PENDING for others).
 */
export async function checkMediaModeration(
  mediaUrl: string,
  mediaType: "image" | "video",
  token?: string | null,
): Promise<{ ok: true } | { ok: false; blocked: boolean; message: string }> {
  try {
    const result = await apiPost<MediaModerationCheckResult>(
      "/api/media/moderation/check",
      {
        mediaUrl,
        mediaType,
        targetType: "pre-send",
      },
      token,
    );
    if (
      String(result.status || "").toLowerCase() === "blocked" ||
      result.blocked === true
    ) {
      return {
        ok: false,
        blocked: true,
        message: result.userMessage?.trim() || GUIDELINES_BLOCK,
      };
    }
    return { ok: true };
  } catch (err) {
    // Soft-allow network/API blips — server create path still moderates.
    console.warn("media moderation check soft-allow:", err);
    return { ok: true };
  }
}
