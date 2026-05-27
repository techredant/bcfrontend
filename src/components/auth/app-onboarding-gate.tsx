"use client";

import { useEffect } from "react";
import { useAuth, useUser } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { StartupSplash } from "@/components/auth/startup-splash";
import {
  getOnboardingMeta,
  resolveOnboardingRoute,
} from "@/lib/onboarding";

export function AppOnboardingGate({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { isLoaded, isSignedIn } = useAuth();
  const { user } = useUser();

  const destination = isLoaded
    ? resolveOnboardingRoute(isSignedIn, getOnboardingMeta(user))
    : null;

  useEffect(() => {
    if (!isLoaded || !destination || destination === "/home") return;
    router.replace(destination);
  }, [destination, isLoaded, router]);

  if (!isLoaded) {
    return <StartupSplash subtitle="Preparing your feed..." />;
  }

  if (!isSignedIn) {
    return <StartupSplash subtitle="Redirecting to sign in..." />;
  }

  if (destination !== "/home") {
    return <StartupSplash subtitle="Finishing setup..." />;
  }

  return <>{children}</>;
}
