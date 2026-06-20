"use client";

import Link from "next/link";
import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { API_PUBLIC_URL } from "@/constants/api";
import { stripNickPrefix } from "@/lib/utils";
import type { PostMention } from "@/types/post";

type MentionTextProps = {
  text: string;
  mentions?: PostMention[];
  className?: string;
  mentionClassName?: string;
};

function findMentionEntry(handle: string, mentions: PostMention[]): PostMention | null {
  const h = stripNickPrefix(handle).toLowerCase();
  if (!h || !mentions?.length) return null;
  for (const m of mentions) {
    if (stripNickPrefix(m.nickName).toLowerCase() === h) return m;
  }
  return null;
}

export function MentionText({
  text,
  mentions = [],
  className,
  mentionClassName = "font-bold text-[#1B3A6B] dark:text-[#6CB4EE] hover:underline",
}: MentionTextProps) {
  const router = useRouter();

  const openMention = useCallback(
    async (rawHandle: string) => {
      const handle = stripNickPrefix(rawHandle);
      if (!handle) return;

      const entry = findMentionEntry(handle, mentions);
      if (entry?.userId) {
        router.push(`/profile/${entry.userId}`);
        return;
      }

      try {
        const res = await fetch(
          `${API_PUBLIC_URL}/api/users/by-nick/${encodeURIComponent(handle)}`,
        );
        if (res.ok) {
          const data = (await res.json()) as { clerkId?: string };
          if (data.clerkId) {
            router.push(`/profile/${data.clerkId}`);
          }
        }
      } catch {
        // ignore — mention stays plain text
      }
    },
    [mentions, router],
  );

  const parts = text.split(/(@+[A-Za-z0-9_]+)/g);

  return (
    <span className={className}>
      {parts.map((part, index) => {
        if (/^@+/.test(part)) {
          const handle = stripNickPrefix(part);
          const entry = findMentionEntry(handle, mentions);
          if (entry?.userId) {
            return (
              <Link
                key={index}
                href={`/profile/${entry.userId}`}
                className={mentionClassName}
                onClick={(e) => e.stopPropagation()}
              >
                @{handle}
              </Link>
            );
          }
          return (
            <button
              key={index}
              type="button"
              className={mentionClassName}
              onClick={(e) => {
                e.stopPropagation();
                void openMention(handle);
              }}
            >
              @{handle}
            </button>
          );
        }
        return <span key={index}>{part}</span>;
      })}
    </span>
  );
}
