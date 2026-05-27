import { AppShell } from "@/components/layout/app-shell";
import { AppOnboardingGate } from "@/components/auth/app-onboarding-gate";
import { AppBootstrap } from "@/components/providers/app-bootstrap";
import { StreamProviders } from "@/components/providers/stream-providers";

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AppOnboardingGate>
      <AppBootstrap>
        <StreamProviders>
          <AppShell>{children}</AppShell>
        </StreamProviders>
      </AppBootstrap>
    </AppOnboardingGate>
  );
}
