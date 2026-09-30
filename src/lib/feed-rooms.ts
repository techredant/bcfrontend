import { shouldLockFeedToHome } from "@/lib/onboarding";

export function levelRoomName(levelType: string, levelValue: string) {
  return `level-${levelType}-${levelValue || "all"}`;
}

/** Must match backend `getFeedRoomsForViewer` so live socket events match the REST feed. */
export function getFeedRoomsForViewer(
  levelType: string,
  levelValue: string,
  options?: { accountType?: string | null; country?: string | null },
): string[] {
  const rooms = new Set<string>();

  // Non-personal / non-Kenya accounts stay on National Home rooms only.
  const lockHome = shouldLockFeedToHome(options?.accountType, options?.country);
  const effectiveType =
    lockHome && levelType !== "home" ? "home" : levelType;
  const effectiveValue =
    effectiveType === "home" && levelType !== "home"
      ? "Home"
      : levelValue;

  if (!effectiveType) return [];

  if (effectiveType === "organization") {
    rooms.add(levelRoomName("organization", effectiveValue));
    return [...rooms];
  }

  rooms.add(levelRoomName(effectiveType, effectiveValue));

  if (effectiveType === "home") {
    rooms.add(levelRoomName("home", "all"));
  }

  return [...rooms];
}
