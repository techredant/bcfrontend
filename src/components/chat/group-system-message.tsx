"use client";

import type { EventComponentProps } from "stream-chat-react";

/** Centered join / leave / admin system lines in group chats. */
export function GroupSystemMessage({ message }: EventComponentProps) {
  const text = message.text?.trim();
  if (!text) return null;

  return (
    <div className="my-2 flex justify-center px-6">
      <span className="rounded-lg bg-muted/80 px-3 py-1.5 text-center text-xs font-medium text-muted-foreground">
        {text}
      </span>
    </div>
  );
}
