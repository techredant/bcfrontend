import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

type Props = {
  count?: number;
  className?: string;
};

export function FeedPostSkeletonList({ count = 4, className }: Props) {
  return (
    <div className={cn("px-2 space-y-1", className)}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="flex gap-2.5 rounded-xl px-3 py-2.5">
          <Skeleton className="h-11 w-11 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2.5 pt-1">
            <Skeleton className="h-3.5 w-28 rounded-full" />
            <Skeleton className="h-4 w-full rounded-lg" />
            <Skeleton className="h-4 w-[85%] rounded-lg" />
          </div>
        </div>
      ))}
    </div>
  );
}
