"use client";

import { useId } from "react";
import { STATUS_RING_UNSEEN, WA_RING_VIEWED } from "@/constants/status-theme";
import type { StatusDocument } from "@/lib/status-user";

type Props = {
  size?: number;
  statuses?: StatusDocument[];
  currentUserId?: string | null;
  forceViewed?: boolean;
  strokeWidth?: number;
  className?: string;
};

export function StatusRing({
  size = 48,
  statuses = [],
  currentUserId,
  forceViewed = false,
  strokeWidth = 3,
  className,
}: Props) {
  const gradId = useId().replace(/:/g, "");
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const list = statuses.length ? statuses : [{} as StatusDocument];
  const total = Math.max(list.length, 1);
  const gap = total > 1 ? 4 : 0;
  const segment = circumference / total;

  const isSegmentViewed = (s: StatusDocument) => {
    if (forceViewed) return true;
    if (!currentUserId) return false;
    return (s.views ?? []).some((v) => String(v.userId) === String(currentUserId));
  };

  const allViewed = forceViewed || list.every(isSegmentViewed);

  return (
    <svg
      width={size}
      height={size}
      className={className}
      style={{ position: "absolute", inset: 0 }}
    >
      {total === 1 ? (
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={allViewed ? WA_RING_VIEWED : STATUS_RING_UNSEEN}
          strokeWidth={strokeWidth}
        />
      ) : (
        <>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#e9edef"
            strokeWidth={strokeWidth}
          />
          {list.map((s, i) => {
            const viewed = isSegmentViewed(s);
            const dashLength = segment - gap;
            return (
              <circle
                key={String(s._id ?? i)}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={viewed ? WA_RING_VIEWED : `url(#${gradId})`}
                strokeWidth={strokeWidth}
                strokeLinecap="round"
                strokeDasharray={`${dashLength} ${circumference}`}
                strokeDashoffset={-i * segment}
                transform={`rotate(-90 ${size / 2} ${size / 2})`}
              />
            );
          })}
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={STATUS_RING_UNSEEN} />
              <stop offset="100%" stopColor="#1D4ED8" />
            </linearGradient>
          </defs>
        </>
      )}
    </svg>
  );
}
