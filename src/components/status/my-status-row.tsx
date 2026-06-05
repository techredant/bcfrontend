"use client";

import Link from "next/link";
import { Camera, Plus } from "lucide-react";
import { useUser } from "@/providers/auth-provider";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  getLatestStatus,
  statusDisplayName,
  type StatusGroup,
} from "@/lib/status-user";
import { statusViewerPath } from "@/lib/stream-story";
import { seedStatusCache } from "@/lib/status-cache";
import { STATUS_RING_SIZE, WA_GREEN } from "@/constants/status-theme";

type Props = {
  group?: StatusGroup;
};

function formatRelativeTime(iso?: string): string {
  if (!iso) return "";
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export function MyStatusRow({ group }: Props) {
  const { user } = useUser();
  const statuses = group?.statuses ?? [];
  const hasStatus = statuses.length > 0;
  const latest = getLatestStatus(statuses);
  const name = statusDisplayName(latest, group);
  const image = latest?.image ?? group?.image ?? user?.imageUrl ?? undefined;
  const viewHref = user?.id
    ? statusViewerPath(user.id)
    : "/status/create";
  const createHref = "/status/create";

  return (
    <div className="flex items-center gap-2.5 px-3 py-2.5">
      <div
        className="relative shrink-0"
        style={{ width: STATUS_RING_SIZE, height: STATUS_RING_SIZE }}
      >
        <Link
          href={hasStatus ? viewHref : createHref}
          className="block h-full w-full"
          aria-label={hasStatus ? "View my status" : "Add status"}
          onClick={() => {
            if (hasStatus && user?.id) seedStatusCache(user.id, statuses);
          }}
        >
          {hasStatus && latest ? (
            <div
              className="h-full w-full overflow-hidden rounded-full ring-2 ring-muted-foreground/40"
              style={{
                backgroundColor: latest.media?.length
                  ? "#000"
                  : (latest.backgroundColor ?? WA_GREEN),
              }}
            >
              {latest.media?.[0] ? (
                latest.media[0].match(/\.(mp4|webm|mov)/i) ? (
                  <video
                    src={latest.media[0]}
                    className="h-full w-full object-cover"
                    muted
                  />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={latest.media[0]}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                )
              ) : (
                <div className="flex h-full w-full items-center justify-center px-2 text-center text-[10px] font-medium leading-tight text-white">
                  {(latest.caption ?? "").slice(0, 40)}
                </div>
              )}
            </div>
          ) : (
            <div className="flex h-full w-full items-center justify-center rounded-full border-2 border-dashed border-border bg-card">
              <Plus className="h-6 w-6 text-muted-foreground" />
            </div>
          )}
        </Link>
        <Link
          href={createHref}
          className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-background text-white"
          style={{ backgroundColor: WA_GREEN }}
          aria-label="Add status"
        >
          <Plus className="h-3.5 w-3.5" />
        </Link>
      </div>

      <Link
        href={hasStatus ? viewHref : createHref}
        className="min-w-0 flex-1"
      >
        <p className="text-base font-semibold">My status</p>
        <p className="truncate text-sm text-muted-foreground">
          {hasStatus
            ? `Tap to view · ${formatRelativeTime(latest?.createdAt)}`
            : "Tap to add status update"}
        </p>
      </Link>

      {hasStatus && (
        <Link
          href={createHref}
          className="p-2 text-primary"
          aria-label="Create new status"
        >
          <Camera className="h-[22px] w-[22px]" />
        </Link>
      )}

      {!hasStatus && user && (
        <Avatar className="sr-only">
          <AvatarImage src={image} />
          <AvatarFallback>{name[0]?.toUpperCase() ?? "?"}</AvatarFallback>
        </Avatar>
      )}
    </div>
  );
}
