import type { Call } from "@stream-io/video-react-sdk";

export type CallMode = "video" | "audio";

type ResolveOptions = {
  /** Mode from the route query (`?mode=video|audio`). */
  urlMode: CallMode;
  /** True when this user started the call from the chat toolbar. */
  isCaller: boolean;
};

/**
 * Resolve whether this session is video or voice.
 * Caller intent from the URL always wins; callee follows call custom + ring metadata.
 */
export function resolveCallMode(
  call: Call | null | undefined,
  { urlMode, isCaller }: ResolveOptions,
): CallMode {
  if (isCaller) {
    return urlMode;
  }

  const custom = call?.state?.custom as { callMode?: string } | undefined;
  if (custom?.callMode === "video") return "video";
  if (custom?.callMode === "audio") return "audio";

  return urlMode;
}
