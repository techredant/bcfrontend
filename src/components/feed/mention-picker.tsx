"use client";

import Image from "next/image";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { filterMentionCandidates, memberDisplayName } from "@/lib/mention-utils";
import { formatNickHandle } from "@/lib/utils";
import type { AppUser } from "@/types/user";

export type MentionListTab = "following" | "followers";

type MentionPickerProps = {
  followers: AppUser[];
  following: AppUser[];
  selectedTab: MentionListTab;
  onTabChange: (tab: MentionListTab) => void;
  onSelect: (user: AppUser) => void;
  query?: string | null;
  loading?: boolean;
  className?: string;
  followingCount?: number;
  followersCount?: number;
};

export function MentionPicker({
  followers,
  following,
  selectedTab,
  onTabChange,
  onSelect,
  query = null,
  loading = false,
  className,
  followingCount,
  followersCount,
}: MentionPickerProps) {
  const tabUsers = selectedTab === "following" ? following : followers;
  const visibleUsers = filterMentionCandidates(tabUsers, query, 50);

  return (
    <div
      className={cn(
        "overflow-hidden rounded-xl border border-border bg-card",
        className,
      )}
    >
      <p className="px-3.5 py-2.5 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
        Mention someone
      </p>

      <div className="flex gap-2 px-3.5 pb-2">
        <MentionTabChip
          label="Following"
          count={followingCount ?? following.length}
          selected={selectedTab === "following"}
          onClick={() => onTabChange("following")}
        />
        <MentionTabChip
          label="Followers"
          count={followersCount ?? followers.length}
          selected={selectedTab === "followers"}
          onClick={() => onTabChange("followers")}
        />
      </div>

      <div className="border-t border-border">
        {loading ? (
          <div className="flex min-h-[120px] items-center justify-center py-8">
            <Loader2 className="h-7 w-7 animate-spin text-primary" />
          </div>
        ) : tabUsers.length === 0 || visibleUsers.length === 0 ? (
          <div className="px-4 py-5 text-center">
            <p className="text-sm font-semibold text-foreground">
              {tabUsers.length === 0
                ? selectedTab === "following"
                  ? "You're not following anyone yet"
                  : "No followers yet"
                : `No one matches "@${query}"`}
            </p>
            {tabUsers.length === 0 ? (
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                Follow people in the community to mention them in your casts.
              </p>
            ) : null}
          </div>
        ) : (
          <ul className="max-h-[280px] overflow-y-auto">
            {visibleUsers.map((member) => (
              <li key={member.clerkId}>
                <button
                  type="button"
                  onClick={() => onSelect(member)}
                  className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left transition-colors hover:bg-muted/50"
                >
                  <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-full bg-muted">
                    {member.image ? (
                      <Image
                        src={member.image}
                        alt=""
                        fill
                        unoptimized
                        className="object-cover"
                      />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center text-xs font-bold text-muted-foreground">
                        {(member.firstName?.[0] ?? "M").toUpperCase()}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold">
                      {formatNickHandle(member.nickName)}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {memberDisplayName(member)}
                    </p>
                  </div>
                  <span className="text-base font-extrabold text-primary">@</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {query && tabUsers.length > 0 ? (
        <p className="px-3.5 py-2 text-[10px] text-muted-foreground">
          Filtering by &quot;@{query}&quot;
        </p>
      ) : null}
    </div>
  );
}

function MentionTabChip({
  label,
  count,
  selected,
  onClick,
}: {
  label: string;
  count: number;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex-1 rounded-lg border px-2 py-2 text-center text-[11px] font-semibold transition-colors",
        selected
          ? "border-primary/45 bg-primary/10 text-primary"
          : "border-border bg-background text-muted-foreground hover:bg-muted/40",
      )}
    >
      {label} ({count})
    </button>
  );
}
