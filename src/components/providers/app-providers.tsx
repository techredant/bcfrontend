"use client";

import { ClerkProvider } from "@clerk/nextjs";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { NavigationLoadingProvider } from "@/components/providers/navigation-loading-provider";
import { Toaster } from "sonner";

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <ClerkProvider>
      <ThemeProvider>
        <NavigationLoadingProvider>{children}</NavigationLoadingProvider>
        <Toaster richColors position="bottom-right" />
      </ThemeProvider>
    </ClerkProvider>
  );
}
