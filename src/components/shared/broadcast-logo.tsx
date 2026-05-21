"use client";

import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

type BroadcastLogoProps = {
  size?: number;
  href?: string;
  className?: string;
  showLabel?: boolean;
};

export function BroadcastLogo({
  size = 32,
  href = "/home",
  className,
  showLabel = false,
}: BroadcastLogoProps) {
  const mark = (
    <span
      className={cn("inline-flex items-center gap-2.5", className)}
    >
      <Image
        src="/broadcast-icon.png"
        alt="Broadcast"
        width={size}
        height={size}
        className="shrink-0 rounded-lg object-contain"
        priority
      />
      {showLabel && (
        <span className="text-xl font-extrabold tracking-tight">Broadcast</span>
      )}
    </span>
  );

  if (href) {
    return (
      <Link
        href={href}
        className="inline-flex transition-opacity hover:opacity-85"
        aria-label="Broadcast home"
      >
        {mark}
      </Link>
    );
  }

  return mark;
}
