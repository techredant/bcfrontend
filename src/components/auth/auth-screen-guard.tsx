"use client";

import { useEffect } from "react";
import { useAuth, useUser } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { StartupSplash } from "@/components/auth/startup-splash";
import {
  getOnboardingMeta,
  resolveOnboardingRoute,
} from "@/lib/onboarding";

export function AuthScreenGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { isLoaded, isSignedIn } = useAuth();
  const { user } = useUser();

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;

    router.replace(
      resolveOnboardingRoute(true, getOnboardingMeta(user)),
    );
  }, [isLoaded, isSignedIn, user, router]);

  if (!isLoaded) return <StartupSplash subtitle="Checking your session..." />;
  if (isSignedIn) return <StartupSplash subtitle="Taking you in..." />;

  return <>{children}</>;
}
