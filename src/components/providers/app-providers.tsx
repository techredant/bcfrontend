"use client";

import { ThemeProvider } from "@/components/providers/theme-provider";
import { NavigationLoadingProvider } from "@/components/providers/navigation-loading-provider";
import { AuthProvider } from "@/providers/auth-provider";
import { Toaster } from "sonner";

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <ThemeProvider>
        <NavigationLoadingProvider>{children}</NavigationLoadingProvider>
        <Toaster richColors position="bottom-right" />
      </ThemeProvider>
    </AuthProvider>
  );
}
