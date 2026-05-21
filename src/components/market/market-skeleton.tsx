export function MarketSkeleton() {
  return (
    <div className="animate-pulse space-y-4 p-4">
      <div className="h-11 rounded-xl bg-muted" />
      <div className="h-9 rounded-full bg-muted" />
      <div className="grid grid-cols-2 gap-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="overflow-hidden rounded-2xl border border-border">
            <div className="aspect-square bg-muted" />
            <div className="space-y-2 p-3">
              <div className="h-3 w-full rounded bg-muted" />
              <div className="h-3 w-2/3 rounded bg-muted" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
