"use client";

import { useUser } from "@clerk/nextjs";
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

export function AccountAvatar({ className, size = "sm" }: AccountAvatarProps) {
  const { user: clerkUser } = useUser();
  const userDetails = useUserStore((s) => s.userDetails);
  const src = accountImage(userDetails, clerkUser);
  const name = accountDisplayName(userDetails, clerkUser);

  return (
    <Avatar
      className={cn(sizeClass[size], className)}
      key={src ?? "fallback"}
    >
      <AvatarImage src={src} alt={name} />
      <AvatarFallback>{name.slice(0, 1).toUpperCase()}</AvatarFallback>
    </Avatar>
  );
}
