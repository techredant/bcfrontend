import { Mic2 } from "lucide-react";
import { cn } from "@/lib/utils";

export function AudioMicPulse({
  className,
  size = "sm",
}: {
  className?: string;
  size?: "sm" | "md" | "lg";
}) {
  const box =
    size === "lg" ? "h-12 w-12" : size === "md" ? "h-11 w-11" : "h-7 w-7";
  const icon =
    size === "lg" ? "h-8 w-8" : size === "md" ? "h-5 w-5" : "h-3.5 w-3.5";
  const rounded = size === "sm" ? "rounded-lg" : "rounded-xl";

  return (
    <span
      className={cn(
        "relative flex shrink-0 items-center justify-center bg-violet-500/20",
        box,
        rounded,
        className,
      )}
      aria-hidden
    >
      <span className="absolute inline-flex h-[88%] w-[88%] animate-ping rounded-full bg-violet-500/45 opacity-55" />
      <Mic2 className={cn("relative z-10 animate-pulse text-violet-400", icon)} />
    </span>
  );
}
