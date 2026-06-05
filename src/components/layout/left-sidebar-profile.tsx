"use client";

import { memo } from "react";
import Link from "next/link";
import { useAuth } from "@/providers/auth-provider";
import {
  accountDisplayName,
  accountNickname,
} from "@/lib/account-display";
import { useUserStore } from "@/stores/userStore";
import { AccountAvatar } from "@/components/shared/account-avatar";
import { VerifiedBadge } from "@/components/shared/VerifiedBadge";
import {
  panelCard,
  panelCardHover,
} from "@/components/layout/panel-card-styles";
import { cn } from "@/lib/utils";

function LeftSidebarProfileInner() {
  const { userId } = useAuth();
  const userDetails = useUserStore((s) => s.userDetails);

  const displayName = userDetails
    ? accountDisplayName(userDetails, null)
    : userId
      ? "Loading…"
      : "Guest";
  const handle = userDetails
    ? accountNickname(userDetails, null)
    : userId
      ? "…"
      : "";

  return (
    <Link
      href="/profile"
      prefetch
      className={cn(
        "mb-3 flex items-center gap-3.5 px-4 py-3.5",
        panelCard,
        panelCardHover,
      )}
    >
      <AccountAvatar size="sm" className="shrink-0 ring-2 ring-[#FE2C55]/20" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <p className="truncate text-sm font-bold leading-snug">
            {displayName}
          </p>
          {userDetails?.isVerified ? <VerifiedBadge size={14} /> : null}
        </div>
        {handle ? (
          <p className="truncate text-xs text-muted-foreground">{handle}</p>
        ) : null}
      </div>
    </Link>
  );
}

export const LeftSidebarProfile = memo(LeftSidebarProfileInner);
