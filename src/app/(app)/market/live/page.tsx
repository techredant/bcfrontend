"use client";

import { Suspense } from "react";
import { MarketLiveDashboard } from "@/components/market/market-live-dashboard";

export default function MarketLivePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[40vh] items-center justify-center text-muted-foreground">
          Loading live market…
        </div>
      }
    >
      <MarketLiveDashboard />
    </Suspense>
  );
}
