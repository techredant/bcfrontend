"use client";

import { Loader2 } from "lucide-react";
import { BroadcastLogo } from "@/components/shared/broadcast-logo";
import { PoliticalPalette } from "@/constants/political-theme";

type StartupSplashProps = {
  subtitle?: string;
};

export function StartupSplash({
  subtitle = "Loading your space...",
}: StartupSplashProps) {
  return (
    <div
      className="flex min-h-screen items-center justify-center px-6"
      style={{
        background:
          "linear-gradient(180deg, #020617 0%, #0F172A 55%, #111827 100%)",
      }}
    >
      <div className="flex flex-col items-center text-center">
        <BroadcastLogo size={96} href={undefined} showLabel={false} />
        <h1 className="mt-6 text-3xl font-black tracking-tight text-white">
          Broadcast
        </h1>
        <p className="mt-2 text-sm font-medium text-white/70">{subtitle}</p>
        <Loader2
          className="mt-6 h-6 w-6 animate-spin"
          style={{ color: PoliticalPalette.gold }}
        />
      </div>
    </div>
  );
}
