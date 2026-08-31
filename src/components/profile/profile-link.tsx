"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { useAuth } from "@/providers/auth-provider";
import {
  fetchProfileUser,
  seedProfile,
  type ProfileSeed,
} from "@/lib/profile-cache";

type Props = Omit<ComponentProps<typeof Link>, "href"> & {
  userId?: string | null;
  /** Author or member data already on screen, used to paint the header instantly. */
  seed?: Omit<ProfileSeed, "clerkId"> | null;
};

/**
 * Link to a profile that hands the destination whatever the current screen already
 * knows about the user, and warms the profile request on hover or focus. Without
 * this the profile page has nothing to show until its first response lands.
 */
export function ProfileLink({
  userId,
  seed,
  onClick,
  onMouseEnter,
  onFocus,
  children,
  ...rest
}: Props) {
  const { getToken } = useAuth();
  const id = userId || "";

  const primeSeed = () => {
    if (id && seed) seedProfile({ clerkId: id, ...seed });
  };

  const warm = () => {
    primeSeed();
    if (id) void fetchProfileUser(id, getToken).catch(() => {});
  };

  return (
    <Link
      {...rest}
      href={id ? `/profile/${id}` : "#"}
      onMouseEnter={(event) => {
        warm();
        onMouseEnter?.(event);
      }}
      onFocus={(event) => {
        warm();
        onFocus?.(event);
      }}
      onClick={(event) => {
        primeSeed();
        onClick?.(event);
      }}
    >
      {children}
    </Link>
  );
}
