import { BadgeCheck } from "lucide-react";
import { cn } from "@/lib/utils";

export function VerifiedBadge({
  className,
  size = 16,
}: {
  className?: string;
  size?: number;
}) {
  return (
    <BadgeCheck
      className={cn("shrink-0 text-sky-500", className)}
      size={size}
      aria-label="Verified"
    />
  );
}
