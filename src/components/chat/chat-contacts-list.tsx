"use client";

import { useMemo, useState } from "react";
import { Loader2, MessageCircle, Search } from "lucide-react";
import { cn, formatNickHandle } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { VerifiedBadge } from "@/components/shared/VerifiedBadge";
import type { AppUser } from "@/types/user";

function contactName(u: AppUser) {
  const full = `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim();
  return full || u.companyName || u.nickName || "Member";
}

type ChatContactsListProps = {
  users: AppUser[];
  loading?: boolean;
  emptyLabel: string;
  startingId: string | null;
  onStartChat: (user: AppUser) => void;
};

export function ChatContactsList({
  users,
  loading,
  emptyLabel,
  startingId,
  onStartChat,
}: ChatContactsListProps) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) => {
      const blob =
        `${u.firstName ?? ""} ${u.lastName ?? ""} ${u.nickName ?? ""} ${u.companyName ?? ""}`.toLowerCase();
      return blob.includes(q);
    });
  }, [users, query]);

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="border-b border-border px-3 py-2">
        <div className="flex items-center gap-2 rounded-full bg-muted px-3 py-2">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search people"
            className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-muted-foreground">
          {emptyLabel}
        </p>
      ) : (
        <ul className="min-h-0 flex-1 overflow-y-auto">
          {filtered.map((u) => {
            const busy = startingId === u.clerkId;
            return (
              <li key={u.clerkId}>
                <button
                  type="button"
                  disabled={Boolean(startingId)}
                  onClick={() => onStartChat(u)}
                  className={cn(
                    "flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-accent/60",
                    busy && "opacity-70",
                  )}
                >
                  <Avatar className="h-10 w-10 shrink-0">
                    <AvatarImage src={u.image} />
                    <AvatarFallback>
                      {contactName(u)[0]?.toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1 truncate text-sm font-semibold">
                      {contactName(u)}
                      {u.isVerified && <VerifiedBadge size={12} />}
                    </p>
                    {u.nickName && (
                      <p className="truncate text-xs text-muted-foreground">
                        {formatNickHandle(u.nickName)}
                      </p>
                    )}
                  </div>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                    {busy ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <MessageCircle className="h-4 w-4" />
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
