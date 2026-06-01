import { Mic2, Radio } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

type Variant = "live" | "audio";

type Props = {
  variant?: Variant;
  title?: string;
  className?: string;
};

export function FeedSessionSkeleton({
  variant = "live",
  title,
  className,
}: Props) {
  const isLive = variant === "live";
  const label = title ?? (isLive ? "Live stream" : "Audio room");
  const Icon = isLive ? Radio : Mic2;

  return (
    <div className={cn("flex min-h-[min(100vh,720px)] flex-col", className)}>
      <header className="flex items-center gap-3 border-b border-border px-4 py-3">
        <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-center gap-2">
            <Icon
              className={cn(
                "h-4 w-4 shrink-0",
                isLive ? "text-[#FE2C55]" : "text-violet-500",
              )}
            />
            <Skeleton className="h-4 w-32 rounded-full" />
          </div>
          <p className="text-xs text-muted-foreground">{label}</p>
        </div>
      </header>

      <div className="flex flex-1 flex-col gap-4 p-4">
        <Skeleton
          className={cn(
            "w-full flex-1 rounded-2xl",
            isLive ? "min-h-[280px] aspect-[9/16] max-h-[420px]" : "min-h-[200px]",
          )}
        />

        {isLive ? (
          <div className="flex justify-center gap-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-11 w-11 rounded-full" />
            ))}
          </div>
        ) : (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="h-12 w-12 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3.5 w-28 rounded-full" />
                  <Skeleton className="h-3 w-20 rounded-full" />
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex gap-2">
          <Skeleton className="h-10 flex-1 rounded-xl" />
          <Skeleton className="h-10 w-24 rounded-xl" />
        </div>
      </div>
    </div>
  );
}
