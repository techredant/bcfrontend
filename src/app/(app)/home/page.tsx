"use client";

import { useState } from "react";
import Link from "next/link";
import { FeedList } from "@/components/feed/feed-list";
import {
  FestiveVerificationRing,
  FestiveVerificationSheet,
  festiveVerificationActive,
} from "@/components/verification/festive-verification";
import { FeedFloatingActions } from "@/components/feed/feed-floating-actions";
import { HomeComposeStrip } from "@/components/feed/home-compose-strip";
import { AppearancePicker } from "@/components/layout/appearance-picker";
import { useUserStore } from "@/stores/userStore";
import { feedHeaderTitle } from "@/constants/political-theme";

export default function HomePage() {
  const currentLevel = useUserStore((s) => s.currentLevel);
  const [festiveOpen, setFestiveOpen] = useState(false);

  const feedTitle = feedHeaderTitle(currentLevel?.type, currentLevel?.value);

  return (
    <div className="relative min-h-screen pb-28">
      <header className="border-b border-border/40 bg-background">
        <div className="flex items-start justify-between gap-3 px-4 pt-3 pb-2">
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-bold tracking-tight">{feedTitle}</h1>
          </div>
          <div className="flex shrink-0 items-center gap-2 pt-1">
            <Link href="/ai" className="rounded-full bg-muted px-3 py-1.5 text-xs font-bold">
              Chat AI
            </Link>
            <AppearancePicker compact />
          </div>
        </div>
      </header>

      {festiveVerificationActive() ? (
        <div className="flex gap-3 overflow-x-auto px-4 py-3">
          <FestiveVerificationRing onOpen={() => setFestiveOpen(true)} />
        </div>
      ) : null}
      <FestiveVerificationSheet open={festiveOpen} onClose={() => setFestiveOpen(false)} />

      <HomeComposeStrip />

      <div className="mx-4 mb-1 h-px bg-gradient-to-r from-transparent via-border/50 to-transparent" />

      <FeedList variant="home" />

      <FeedFloatingActions />
    </div>
  );
}
