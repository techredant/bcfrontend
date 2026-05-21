"use client";

import { LeftSidebar } from "@/components/layout/left-sidebar";
import { RightPanel } from "@/components/layout/right-panel";
import { ComposeModal } from "@/components/feed/compose-modal";

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-screen max-w-[1400px] justify-center">
      <LeftSidebar />
      <main className="min-h-screen w-full max-w-[600px] flex-1 shadow-[inset_0_0_0_1px] shadow-border/40">
        {children}
      </main>
      <RightPanel />
      <ComposeModal />
    </div>
  );
}
