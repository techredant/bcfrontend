"use client";

import { useUser } from "@clerk/nextjs";
import { ImagePlus } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useUiStore } from "@/stores/uiStore";
import { useUserStore } from "@/stores/userStore";

export function HomeComposeStrip() {
  const { user } = useUser();
  const userDetails = useUserStore((s) => s.userDetails);
  const setComposeOpen = useUiStore((s) => s.setComposeOpen);

  const name =
    `${userDetails?.firstName ?? ""} ${userDetails?.lastName ?? ""}`.trim() ||
    "You";

  return (
    <button
      type="button"
      onClick={() => setComposeOpen(true)}
      className="flex w-full items-center gap-3 px-4 py-4 text-left transition-colors hover:bg-accent/40"
    >
      <Avatar className="h-11 w-11 shrink-0">
        <AvatarImage src={userDetails?.image ?? user?.imageUrl} />
        <AvatarFallback>{name[0]?.toUpperCase()}</AvatarFallback>
      </Avatar>
      <span className="flex-1 rounded-full bg-muted/80 px-4 py-3 text-[15px] text-muted-foreground">
        What&apos;s happening in your community?
      </span>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-primary">
        <ImagePlus className="h-5 w-5" />
      </span>
    </button>
  );
}
