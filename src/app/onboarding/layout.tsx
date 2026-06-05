"use client";

import { useEffect } from "react";
import { useAuth, useUser } from "@/providers/auth-provider";
import { usePathname, useRouter } from "next/navigation";
import { StartupSplash } from "@/components/auth/startup-splash";
import {
  getOnboardingMeta,
  resolveOnboardingRoute,
} from "@/lib/onboarding";

export default function OnboardingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { isLoaded, isSignedIn } = useAuth();
  const { user } = useUser();

  const destination = isLoaded
    ? resolveOnboardingRoute(isSignedIn, getOnboardingMeta(user))
    : null;

  useEffect(() => {
    if (!isLoaded || !destination) return;

    if (!isSignedIn) {
      router.replace("/sign-in");
      return;
    }

    if (destination === "/home") {
      router.replace("/home");
      return;
    }

    if (pathname !== destination) {
      router.replace(destination);
    }
  }, [destination, isLoaded, isSignedIn, pathname, router]);

  if (!isLoaded) {
    return <StartupSplash />;
  }

  if (!isSignedIn) {
    return <StartupSplash />;
  }

  if (destination === "/home") {
    return <StartupSplash />;
  }

  return (
    <div className="min-h-screen bg-background text-foreground">{children}</div>
  );
}
