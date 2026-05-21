import { AppShell } from "@/components/layout/app-shell";
import { AppBootstrap } from "@/components/providers/app-bootstrap";
import { StreamProviders } from "@/components/providers/stream-providers";

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AppBootstrap>
      <StreamProviders>
        <AppShell>{children}</AppShell>
      </StreamProviders>
    </AppBootstrap>
  );
}
