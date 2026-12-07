"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FestiveVerificationRing,
  FestiveVerificationSheet,
  festiveVerificationActive,
} from "@/components/verification/festive-verification";
import Link from "next/link";
import { useAuth, useUser } from "@/providers/auth-provider";
import { Plus } from "lucide-react";
import {
  fetchStatusFeed,
  getStatusSnapshot,
  patchStatusViewed,
  prependStatusFromSocket,
} from "@/lib/status-feed";
import { bindStatusSocket } from "@/lib/status-socket";
import { StatusRing } from "@/components/status/status-ring";
import { PresenceAvatar } from "@/components/presence/presence-avatar";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { MyStatusRow } from "@/components/status/my-status-row";
import {
  getLatestStatus,
  groupStatuses,
  isGroupUnviewed,
  statusDisplayName,
  type StatusDocument,
  type StatusGroup,
} from "@/lib/status-user";
import { statusViewerPath } from "@/lib/stream-story";
import { WA_GREEN } from "@/constants/status-theme";
import { seedStatusCache } from "@/lib/status-cache";

function StatusListRow({
  group,
  allUserIds,
  userIndex,
  viewerId,
}: {
  group: StatusGroup;
  allUserIds: string[];
  userIndex: number;
  viewerId: string | null;
}) {
  const latest = getLatestStatus(group.statuses);
  const name = statusDisplayName(latest, group);
  const count = group.statuses.length;
  const href = statusViewerPath(group.userId, { allUserIds, userIndex });

  return (
    <li>
      <Link
        href={href}
        onClick={() => seedStatusCache(group.userId, group.statuses)}
        className="flex items-center gap-2.5 px-3 py-2.5 transition-colors hover:bg-accent/40"
      >
        <div className="relative h-12 w-12 shrink-0">
          <StatusRing
            size={48}
            statuses={group.statuses}
            currentUserId={viewerId}
            className="pointer-events-none"
          />
          <PresenceAvatar
            userId={group.userId}
            size={48}
            image={group.image}
            fallback={name}
            className="absolute inset-[3px] overflow-hidden rounded-full"
          >
            <Avatar className="h-[42px] w-[42px]">
              <AvatarImage src={group.image} />
              <AvatarFallback>{name[0]?.toUpperCase() ?? "?"}</AvatarFallback>
            </Avatar>
          </PresenceAvatar>
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{name}</p>
          <p className="text-sm text-muted-foreground">
            {count} update{count === 1 ? "" : "s"}
          </p>
        </div>
      </Link>
    </li>
  );
}

export default function StatusPage() {
  const { getToken } = useAuth();
  const { user } = useUser();
  const viewerId = user?.id ?? null;

  const [raw, setRaw] = useState<StatusDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [festiveOpen, setFestiveOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getToken();
      const list = await fetchStatusFeed(token, viewerId);
      setRaw(list);
    } catch (err) {
      console.error(err);
      setRaw([]);
    } finally {
      setLoading(false);
    }
  }, [getToken, viewerId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const unbind = bindStatusSocket({
      onCreated: (status) => {
        prependStatusFromSocket(status as StatusDocument);
        setRaw(getStatusSnapshot());
      },
      onViewed: (payload) => {
        patchStatusViewed(payload.statusId, payload.views ?? []);
        setRaw(getStatusSnapshot());
      },
    });
    return unbind;
  }, []);

  const { myGroup, recent, viewed, hasAny, browseUserIds } = useMemo(() => {
    const grouped = groupStatuses(raw);
    const mine = grouped.find((g) => g.userId === viewerId);
    const others = grouped.filter((g) => g.userId !== viewerId);
    const unviewed = others.filter((g) => isGroupUnviewed(g, viewerId));
    const seen = others.filter((g) => !isGroupUnviewed(g, viewerId));
    const browseUserIds = [...unviewed, ...seen].map((g) => g.userId);
    return {
      myGroup: mine,
      recent: unviewed,
      viewed: seen,
      hasAny: grouped.length > 0,
      browseUserIds,
    };
  }, [raw, viewerId]);

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-border bg-background/80 backdrop-blur-md">
        <div className="flex items-center justify-between px-3 py-2.5">
          <div>
            <h1 className="text-xl font-bold">Status</h1>
            <p className="text-sm text-muted-foreground">
              Stories from your network
            </p>
          </div>
          <Link
            href="/status/create"
            className="flex h-10 w-10 items-center justify-center rounded-full text-white"
            style={{ backgroundColor: WA_GREEN }}
            aria-label="Create status"
          >
            <Plus className="h-5 w-5" />
          </Link>
        </div>
      </header>

      {festiveVerificationActive() ? (
        <div className="flex gap-3 overflow-x-auto px-3 py-3">
          <FestiveVerificationRing onOpen={() => setFestiveOpen(true)} />
        </div>
      ) : null}
      <FestiveVerificationSheet open={festiveOpen} onClose={() => setFestiveOpen(false)} />

      <MyStatusRow group={myGroup} />

      {loading ? (
        <ul className="divide-y divide-border px-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <li key={i} className="flex items-center gap-2.5 py-2.5">
              <Skeleton className="h-12 w-12 shrink-0 rounded-full" />
              <div className="min-w-0 flex-1 space-y-2">
                <Skeleton className="h-4 w-36 rounded-full" />
                <Skeleton className="h-3 w-24 rounded-full" />
              </div>
            </li>
          ))}
        </ul>
      ) : !hasAny ? (
        <div className="px-4 py-8 text-center">
          <p className="text-muted-foreground">No status updates yet.</p>
          <Link
            href="/status/create"
            className="mt-4 inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white"
            style={{ backgroundColor: WA_GREEN }}
          >
            <Plus className="h-4 w-4" />
            Add your status
          </Link>
        </div>
      ) : (
        <div>
          {recent.length > 0 && (
            <section>
              <h2 className="px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Recent updates
              </h2>
              <ul className="divide-y divide-border">
                {recent.map((group) => (
                  <StatusListRow
                    key={group.userId}
                    group={group}
                    allUserIds={browseUserIds}
                    userIndex={browseUserIds.indexOf(group.userId)}
                    viewerId={viewerId}
                  />
                ))}
              </ul>
            </section>
          )}
          {viewed.length > 0 && (
            <section>
              <h2 className="px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Viewed updates
              </h2>
              <ul className="divide-y divide-border">
                {viewed.map((group) => (
                  <StatusListRow
                    key={group.userId}
                    group={group}
                    allUserIds={browseUserIds}
                    userIndex={browseUserIds.indexOf(group.userId)}
                    viewerId={viewerId}
                  />
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </>
  );
}
