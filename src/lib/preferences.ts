const LANGUAGE_KEY = "broadcast.language";
const AUTOPLAY_KEY = "broadcast.videoAutoplay";

export type VideoAutoplay = "always" | "off";

export const APP_LANGUAGES = [
  { tag: "", label: "Device language" },
  { tag: "en", label: "English" },
  { tag: "sw", label: "Kiswahili" },
  { tag: "fr", label: "Français" },
  { tag: "ar", label: "العربية" },
  { tag: "pt", label: "Português" },
  { tag: "es", label: "Español" },
  { tag: "am", label: "አማርኛ" },
] as const;

export function preferredLanguageTag(): string {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem(LANGUAGE_KEY) ?? "";
}

export function setPreferredLanguageTag(tag: string) {
  if (typeof window === "undefined") return;
  if (!tag) window.localStorage.removeItem(LANGUAGE_KEY);
  else window.localStorage.setItem(LANGUAGE_KEY, tag);
}

export function videoAutoplayPreference(): VideoAutoplay {
  if (typeof window === "undefined") return "always";
  return window.localStorage.getItem(AUTOPLAY_KEY) === "off" ? "off" : "always";
}

export function setVideoAutoplayPreference(value: VideoAutoplay) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(AUTOPLAY_KEY, value);
}
