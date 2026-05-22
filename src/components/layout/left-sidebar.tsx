"use client";

import { memo } from "react";
import { BroadcastLogo } from "@/components/shared/broadcast-logo";
import { LeftSidebarNav } from "@/components/layout/left-sidebar-nav";
import { LeftSidebarProfile } from "@/components/layout/left-sidebar-profile";
import { ScrollArea } from "@/components/ui/scroll-area";
import { panelCard } from "@/components/layout/panel-card-styles";
import { cn } from "@/lib/utils";

function LeftSidebarInner() {
  return (
    <aside className="sticky top-0 flex h-screen w-[300px] shrink-0 flex-col overflow-hidden bg-transparent">
      <ScrollArea className="h-full px-4 py-3">
        <div className={cn("mb-3 px-4 py-3.5", panelCard)}>
          <BroadcastLogo size={34} showLabel />
          <p className="mt-1.5 text-[10px] font-medium tracking-wide text-muted-foreground">
            Civic media · every ward
          </p>
        </div>

        <LeftSidebarProfile />
        <LeftSidebarNav />
      </ScrollArea>
    </aside>
  );
}

export const LeftSidebar = memo(LeftSidebarInner);
