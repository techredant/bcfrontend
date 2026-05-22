"use client";

import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { LeftSidebar } from "@/components/layout/left-sidebar";
import { RightPanel } from "@/components/layout/right-panel";
import { ChatMessagePanel } from "@/components/chat/chat-message-panel";
import { ComposeModal } from "@/components/feed/compose-modal";

function getMessagesChannelId(pathname: string | null): string | null {
  if (!pathname?.startsWith("/messages") || pathname.startsWith("/messages/call/")) {
    return null;
  }
  const match = pathname.match(/^\/messages\/([^/]+)$/);
  return match?.[1] ? decodeURIComponent(match[1]) : null;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isCallRoute = pathname?.startsWith("/messages/call/") ?? false;
  const isMessagesRoute =
    (pathname?.startsWith("/messages") ?? false) && !isCallRoute;
  const messagesChannelId = getMessagesChannelId(pathname);

  return (
    <div
      className={cn(
        "mx-auto flex min-h-screen w-full max-w-[1400px]",
        isMessagesRoute || isCallRoute ? "justify-start" : "justify-center",
      )}
    >
      <LeftSidebar />
      <main
        className={cn(
          "min-h-screen min-w-0",
          isCallRoute && "w-full flex-1",
          isMessagesRoute && "w-[340px] shrink-0",
          !isMessagesRoute && !isCallRoute && "w-full flex-1 max-w-[600px]",
        )}
      >
        {children}
      </main>
      {isMessagesRoute ? (
        <ChatMessagePanel channelId={messagesChannelId} />
      ) : (
        !isCallRoute && <RightPanel />
      )}
      <ComposeModal />
    </div>
  );
}
