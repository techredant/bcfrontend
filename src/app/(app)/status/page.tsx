"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@clerk/nextjs";
import { apiGet } from "@/lib/api";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { PresenceAvatar } from "@/components/presence/presence-avatar";

type StatusUser = {
  userId: string;
  user?: {
    firstName?: string;
    lastName?: string;
    nickName?: string;
    image?: string;
  };
  statuses?: { _id: string; createdAt?: string }[];
};

function displayName(row: StatusUser) {
  const u = row.user;
  if (!u) return "Member";
  const full = `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim();
  return full || u.nickName || "Member";
}

export default function StatusPage() {
  const { getToken } = useAuth();
  const [rows, setRows] = useState<StatusUser[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getToken();
      const data = await apiGet<StatusUser[] | { users?: StatusUser[] }>(
        "/api/status",
        token,
      );
      const list = Array.isArray(data)
        ? data
        : (data as { users?: StatusUser[] }).users ?? [];
      setRows(list);
    } catch (err) {
      console.error(err);
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-border bg-background/80 backdrop-blur-md">
        <h1 className="px-4 py-3 text-xl font-bold">Status</h1>
        <p className="px-4 pb-3 text-sm text-muted-foreground">
          Stories from your network
        </p>
      </header>
      {loading ? (
        <p className="p-8 text-center text-muted-foreground">Loading status…</p>
      ) : rows.length === 0 ? (
        <p className="p-8 text-center text-muted-foreground">
          No status updates yet. Post from the mobile app.
        </p>
      ) : (
        <ul className="divide-y divide-border">
          {rows.map((row) => (
            <li key={row.userId}>
              <Link
                href={`/profile/${row.userId}`}
                className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-accent/40"
              >
                <PresenceAvatar
                  userId={row.userId}
                  size={48}
                  image={row.user?.image}
                  fallback={displayName(row)}
                >
                  <Avatar className="h-12 w-12 ring-2 ring-primary ring-offset-2 ring-offset-background">
                    <AvatarImage src={row.user?.image} />
                    <AvatarFallback>
                      {displayName(row)[0]?.toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                </PresenceAvatar>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{displayName(row)}</p>
                  <p className="text-sm text-muted-foreground">
                    {(row.statuses?.length ?? 0) > 0
                      ? `${row.statuses!.length} update${row.statuses!.length === 1 ? "" : "s"}`
                      : "No updates"}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
