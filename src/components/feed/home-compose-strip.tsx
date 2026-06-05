"use client";

import { useAuth } from "@/providers/auth-provider";
import { ImagePlus } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { accountDisplayName, accountImage } from "@/lib/account-display";
import { useUiStore } from "@/stores/uiStore";
import { useUserStore } from "@/stores/userStore";

export function HomeComposeStrip() {
  const { userId } = useAuth();
  const userDetails = useUserStore((s) => s.userDetails);
  const setComposeOpen = useUiStore((s) => s.setComposeOpen);

  const name = accountDisplayName(userDetails, null) || "You";
  const avatarSrc = accountImage(userDetails, null, userId);

  return (
    <button
      type="button"
      onClick={() => setComposeOpen(true)}
      className="flex w-full items-center gap-2.5 px-4 py-2 text-left transition-colors hover:bg-accent/40"
    >
      <Avatar className="h-10 w-10 shrink-0">
        <AvatarImage key={avatarSrc} src={avatarSrc} />
        <AvatarFallback>{name[0]?.toUpperCase()}</AvatarFallback>
      </Avatar>
      <span className="flex-1 rounded-full bg-muted/80 px-4 py-2 text-[15px] text-muted-foreground">
        What&apos;s happening in your community?
      </span>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-primary">
        <ImagePlus className="h-5 w-5" />
      </span>
    </button>
  );
}
