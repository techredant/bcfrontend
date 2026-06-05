"use client";

import { useEffect } from "react";
import { useAuth, useUser } from "@/providers/auth-provider";
import { useRouter } from "next/navigation";
import { StartupSplash } from "@/components/auth/startup-splash";
import {
  getOnboardingMeta,
  resolveOnboardingRoute,
} from "@/lib/onboarding";

export function StartupPage() {
  const router = useRouter();
  const { isLoaded, isSignedIn } = useAuth();
  const { user } = useUser();

  useEffect(() => {
    if (!isLoaded) return;

    const destination = resolveOnboardingRoute(
      isSignedIn,
      getOnboardingMeta(user),
    );

    router.replace(destination);
  }, [isLoaded, isSignedIn, user, router]);

  return <StartupSplash />;
}
