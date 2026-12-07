"use client";

import { useState } from "react";
import Link from "next/link";
import { useAuth } from "@/providers/auth-provider";
import { listCommunityGroups, type CommunityGroup } from "@/lib/community-groups";
import { useUiStore } from "@/stores/uiStore";

export function PostDestination() {
  const { getToken } = useAuth();
  const target = useUiStore((s) => s.composeTarget);
  const setComposeTarget = useUiStore((s) => s.setComposeTarget);
  const [open, setOpen] = useState(false);
  const [groups, setGroups] = useState<CommunityGroup[] | null>(null);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setOpen(true);
    if (groups) return;
    setLoading(true);
    try {
      const token = await getToken();
      const data = await listCommunityGroups(token, { mine: true });
      setGroups(
        (data.groups || []).filter((group) => group.membership?.status === "active" && group.canPost !== false),
      );
    } catch (err) {
      console.error(err);
      setGroups([]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mb-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center rounded-full border border-border bg-muted/40 px-3 py-1.5 text-[11px] font-semibold text-primary">
          {target.type === "group" ? `Group · ${target.name}` : "Home feed"}
        </span>
        {target.type === "group" ? (
          <button
            type="button"
            onClick={() => {
              setComposeTarget({ type: "home" });
              setOpen(false);
            }}
            className="text-[11px] font-semibold text-muted-foreground hover:text-foreground"
          >
            Post to Home instead
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void load()}
            className="text-[11px] font-semibold text-muted-foreground hover:text-foreground"
          >
            Post in a group
          </button>
        )}
      </div>
      {open && target.type === "home" ? (
        <div className="mt-2 max-h-40 overflow-y-auto rounded-xl border border-border bg-background">
          {loading ? (
            <p className="px-3 py-2 text-xs text-muted-foreground">Loading your groups…</p>
          ) : groups && groups.length > 0 ? (
            groups.map((group) => (
              <button
                key={group._id}
                type="button"
                onClick={() => {
                  setComposeTarget({
                    type: "group",
                    id: group._id,
                    name: group.name,
                    privacy: group.privacy,
                  });
                  setOpen(false);
                }}
                className="block w-full truncate px-3 py-2 text-left text-sm font-semibold hover:bg-muted/50"
              >
                {group.name}
                <span className="ml-2 text-[11px] font-medium text-muted-foreground">
                  {group.privacy === "private" ? "Private" : "Public"}
                </span>
              </button>
            ))
          ) : (
            <p className="px-3 py-2 text-xs text-muted-foreground">
              You haven&apos;t joined a group you can post in.{" "}
              <Link href="/groups" className="font-semibold text-primary">
                Browse groups
              </Link>
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}
