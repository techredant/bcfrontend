"use client";

import Link from "next/link";
import { Camera, Plus } from "lucide-react";
import { useUser } from "@clerk/nextjs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  getLatestStatus,
  statusDisplayName,
  type StatusGroup,
} from "@/lib/status-user";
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

  return (
    <div className="flex items-center gap-3.5 px-4 py-3.5">
      <Link
        href="/status/create"
        className="relative shrink-0"
        style={{ width: STATUS_RING_SIZE, height: STATUS_RING_SIZE }}
        aria-label="Add status"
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
          <div
            className="flex h-full w-full items-center justify-center rounded-full border-2 border-dashed border-border bg-card"
            style={{ width: STATUS_RING_SIZE, height: STATUS_RING_SIZE }}
          >
            <Plus className="h-6 w-6 text-muted-foreground" />
          </div>
        )}
        <span
          className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-background text-white"
          style={{ backgroundColor: WA_GREEN }}
        >
          <Plus className="h-3.5 w-3.5" />
        </span>
      </Link>

      <Link href="/status/create" className="min-w-0 flex-1">
        <p className="text-base font-semibold">My status</p>
        <p className="truncate text-sm text-muted-foreground">
          {hasStatus
            ? `Tap to add · ${formatRelativeTime(latest?.createdAt)}`
            : "Tap to add status update"}
        </p>
      </Link>

      {hasStatus && (
        <Link
          href="/status/create"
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
