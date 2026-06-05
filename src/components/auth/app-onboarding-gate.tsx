"use client";

import { useEffect } from "react";
import { useAuth, useUser } from "@/providers/auth-provider";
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
    return <StartupSplash />;
  }

  if (!isSignedIn) {
    return <StartupSplash />;
  }

  if (destination !== "/home") {
    return <StartupSplash />;
  }

  return <>{children}</>;
}
