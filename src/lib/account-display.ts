import { formatNickHandle } from "@/lib/utils";
import type { AppUser } from "@/types/user";

type ClerkUserLike = {
  imageUrl?: string | null;
  fullName?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  username?: string | null;
  primaryEmailAddress?: { emailAddress?: string } | null;
} | null;

/** Single source for sidebar, settings, and profile chrome. */
export function accountImage(
  userDetails: AppUser | null | undefined,
  clerkUser?: ClerkUserLike,
): string | undefined {
  return userDetails?.image ?? clerkUser?.imageUrl ?? undefined;
}

export function accountDisplayName(
  userDetails: AppUser | null | undefined,
  clerkUser?: ClerkUserLike,
): string {
  if (userDetails) {
    const full =
      `${userDetails.firstName ?? ""} ${userDetails.lastName ?? ""} ${userDetails.companyName ?? ""}`.trim();
    if (full) return full;
    if (userDetails.nickName) return userDetails.nickName.replace(/^@/, "");
  }
  if (clerkUser?.fullName) return clerkUser.fullName;
  return "Account";
}

export function accountNickname(
  userDetails: AppUser | null | undefined,
  clerkUser?: ClerkUserLike,
): string {
  if (userDetails?.nickName) {
    return formatNickHandle(userDetails.nickName);
  }
  if (clerkUser?.username) {
    return formatNickHandle(clerkUser.username);
  }
  const primary = clerkUser?.primaryEmailAddress?.emailAddress;
  if (primary) return primary.split("@")[0];
  return "@member";
}
