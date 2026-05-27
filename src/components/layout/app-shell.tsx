"use client";

import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { LeftSidebar } from "@/components/layout/left-sidebar";
import { RightPanel } from "@/components/layout/right-panel";
import { ChatMessagePanel } from "@/components/chat/chat-message-panel";
import { ComposeModal } from "@/components/feed/compose-modal";

function isFullWidthMessagesRoute(pathname: string | null): boolean {
  if (!pathname?.startsWith("/messages")) return false;
  return (
    pathname.startsWith("/messages/call/") ||
    pathname.startsWith("/messages/group/") ||
    pathname === "/messages/create-group"
  );
}

function getMessagesChannelId(pathname: string | null): string | null {
  if (!pathname?.startsWith("/messages") || isFullWidthMessagesRoute(pathname)) {
    return null;
  }
  const match = pathname.match(/^\/messages\/([^/]+)$/);
  return match?.[1] ? decodeURIComponent(match[1]) : null;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isFullWidthMessages = isFullWidthMessagesRoute(pathname);
  const isMessagesRoute =
    (pathname?.startsWith("/messages") ?? false) && !isFullWidthMessages;
  const messagesChannelId = getMessagesChannelId(pathname);

  return (
    <div
      className={cn(
        "mx-auto flex min-h-screen w-full max-w-[1400px]",
        isMessagesRoute || isFullWidthMessages
          ? "justify-start"
          : "justify-center",
      )}
    >
      <LeftSidebar />
      <main
        className={cn(
          "min-h-screen min-w-0",
          isFullWidthMessages && "w-full flex-1",
          isMessagesRoute && "w-[380px] shrink-0 border-r border-border/60",
          !isMessagesRoute &&
            !isFullWidthMessages &&
            "w-full flex-1 max-w-[600px]",
        )}
      >
        {children}
      </main>
      {isMessagesRoute ? (
        <ChatMessagePanel channelId={messagesChannelId} />
      ) : (
        !isFullWidthMessages && <RightPanel />
      )}
      <ComposeModal />
    </div>
  );
}
