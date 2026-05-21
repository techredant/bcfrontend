"use client";

import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { LeftSidebar } from "@/components/layout/left-sidebar";
import { RightPanel } from "@/components/layout/right-panel";
import { ComposeModal } from "@/components/feed/compose-modal";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isChatRoute = pathname?.startsWith("/messages") ?? false;

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-[1400px] justify-center">
      <LeftSidebar />
      <main
        className={cn(
          "min-h-screen w-full min-w-0 flex-1 shadow-[inset_0_0_0_1px] shadow-border/40",
          isChatRoute ? "max-w-[960px]" : "max-w-[600px]",
        )}
      >
        {children}
      </main>
      {!isChatRoute && <RightPanel />}
      <ComposeModal />
    </div>
  );
}
