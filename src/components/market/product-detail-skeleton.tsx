import { Skeleton } from "@/components/ui/skeleton";

export function ProductDetailSkeleton() {
  return (
    <div className="animate-pulse pb-24">
      <div className="flex items-center gap-3 border-b border-border px-4 py-3">
        <Skeleton className="h-9 w-9 rounded-full" />
        <Skeleton className="h-5 w-32 rounded-full" />
      </div>

      <Skeleton className="aspect-square w-full max-h-[420px]" />

      <div className="space-y-4 p-4">
        <Skeleton className="h-7 w-4/5 max-w-md rounded-lg" />
        <Skeleton className="h-6 w-28 rounded-full" />
        <Skeleton className="h-4 w-full rounded-lg" />
        <Skeleton className="h-4 w-[90%] rounded-lg" />

        <div className="flex items-center gap-3 pt-2">
          <Skeleton className="h-12 w-12 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-36 rounded-full" />
            <Skeleton className="h-3 w-24 rounded-full" />
          </div>
        </div>

        <div className="flex gap-2 pt-2">
          <Skeleton className="h-11 flex-1 rounded-xl" />
          <Skeleton className="h-11 w-11 rounded-xl" />
          <Skeleton className="h-11 w-11 rounded-xl" />
        </div>

        <Skeleton className="mt-4 h-5 w-40 rounded-full" />
        <div className="grid grid-cols-2 gap-3">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="overflow-hidden rounded-2xl border border-border">
              <Skeleton className="aspect-square w-full" />
              <div className="space-y-2 p-3">
                <Skeleton className="h-3 w-full rounded-full" />
                <Skeleton className="h-3 w-2/3 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
