import { Suspense } from "react";
import { LiveDashboard } from "@/components/live/live-dashboard";

export default function LivePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[40vh] items-center justify-center text-muted-foreground">
          Loading live…
        </div>
      }
    >
      <LiveDashboard />
    </Suspense>
  );
}
