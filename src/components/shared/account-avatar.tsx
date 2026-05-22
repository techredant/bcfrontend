"use client";

import { memo } from "react";
import { cn } from "@/lib/utils";
import { accountImage, accountDisplayName } from "@/lib/account-display";
import { useUserStore } from "@/stores/userStore";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

type AccountAvatarProps = {
  className?: string;
  size?: "sm" | "md" | "lg";
};

const sizeClass = {
  sm: "h-10 w-10",
  md: "h-12 w-12",
  lg: "h-16 w-16",
};

function AccountAvatarInner({ className, size = "sm" }: AccountAvatarProps) {
  const userDetails = useUserStore((s) => s.userDetails);
  const src = accountImage(userDetails, null);
  const name = accountDisplayName(userDetails, null);

  return (
    <Avatar className={cn(sizeClass[size], className)}>
      {src ? <AvatarImage src={src} alt={name} /> : null}
      <AvatarFallback>{name.slice(0, 1).toUpperCase()}</AvatarFallback>
    </Avatar>
  );
}

export const AccountAvatar = memo(AccountAvatarInner);
