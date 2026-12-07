"use client";

import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/providers/auth-provider";
import { Search } from "lucide-react";
import { apiGet } from "@/lib/api";
import { useUiStore } from "@/stores/uiStore";
import { PresenceAvatar } from "@/components/presence/presence-avatar";
import { VerifiedBadge } from "@/components/shared/VerifiedBadge";
import { ProfileLink } from "@/components/profile/profile-link";
import { profileSeedFrom } from "@/lib/profile-cache";
import { formatNickHandle } from "@/lib/utils";
import type { AppUser } from "@/types/user";

export default function SearchPage() {
  const { getToken } = useAuth();
  const searchParams = useSearchParams();
  const searchQuery = useUiStore((s) => s.searchQuery);
  const setSearchQuery = useUiStore((s) => s.setSearchQuery);
  const [results, setResults] = useState<AppUser[]>([]);
  const [loading, setLoading] = useState(false);

  const runSearch = useCallback(
    async (q: string) => {
      if (!q.trim()) {
        setResults([]);
        return;
      }
      setLoading(true);
      try {
        const token = await getToken();
        const data = await apiGet<{ users?: AppUser[] } | AppUser[]>(
          `/api/users/search?q=${encodeURIComponent(q)}`,
          token,
        );
        const list = Array.isArray(data)
          ? data
          : (data as { users?: AppUser[] }).users ?? [];
        setResults(list);
      } catch (err) {
        console.error(err);
        setResults([]);
      } finally {
        setLoading(false);
      }
    },
    [getToken],
  );

  useEffect(() => {
    const q = searchParams.get("q") ?? "";
    if (!q) return;
    setSearchQuery(q);
    void runSearch(q);
  }, [runSearch, searchParams, setSearchQuery]);

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-border bg-background/80 backdrop-blur-md">
        <h1 className="px-4 py-3 text-xl font-bold">Search</h1>
      </header>
      <div className="p-4">
        <div className="flex items-center gap-2 rounded-full bg-muted px-4 py-3">
          <Search className="h-5 w-5 text-muted-foreground" />
          <input
            type="search"
            placeholder="Search people"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              void runSearch(e.target.value);
            }}
            className="w-full bg-transparent outline-none"
          />
        </div>
        {loading && (
          <p className="mt-4 text-sm text-muted-foreground">Searching…</p>
        )}
        <ul className="mt-4 divide-y divide-border">
          {results.map((u) => {
            const name =
              `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim() ||
              u.companyName ||
              "Member";
            return (
              <li key={u.clerkId}>
                <ProfileLink
                  userId={u.clerkId}
                  seed={profileSeedFrom(u)}
                  className="flex items-center gap-3 px-2 py-4 transition-colors hover:bg-accent/40"
                >
                  <PresenceAvatar
                    userId={u.clerkId}
                    size={40}
                    image={u.image}
                    fallback={name}
                    verified={u.isVerified}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1">
                      <span className="font-bold">{name}</span>
                      {u.isVerified && <VerifiedBadge size={14} />}
                    </div>
                    {u.nickName && (
                      <p className="text-sm text-muted-foreground">
                        {formatNickHandle(u.nickName)}
                      </p>
                    )}
                  </div>
                </ProfileLink>
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
}
