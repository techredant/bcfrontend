"use client";

import { useTheme } from "next-themes";
import { UserButton, useClerk } from "@clerk/nextjs";
import { Moon, Sun, Monitor, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useUserStore } from "@/stores/userStore";
import { Button } from "@/components/ui/button";

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const { signOut } = useClerk();
  const userDetails = useUserStore((s) => s.userDetails);

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-border bg-background/80 backdrop-blur-md">
        <h1 className="px-4 py-3 text-xl font-bold">Settings</h1>
      </header>
      <div className="divide-y divide-border">
        <section className="p-4">
          <h2 className="mb-3 text-sm font-semibold text-muted-foreground">
            Account
          </h2>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <UserButton />
              <div>
                <p className="font-semibold">
                  {userDetails?.firstName} {userDetails?.lastName}
                </p>
                <p className="text-sm text-muted-foreground">
                  {userDetails?.email}
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="p-4">
          <h2 className="mb-3 text-sm font-semibold text-muted-foreground">
            Appearance
          </h2>
          <div className="flex gap-2">
            {[
              { id: "light", icon: Sun, label: "Light" },
              { id: "dark", icon: Moon, label: "Dark" },
              { id: "system", icon: Monitor, label: "System" },
            ].map(({ id, icon: Icon, label }) => (
              <Button
                key={id}
                variant={theme === id ? "default" : "outline"}
                size="sm"
                onClick={() => setTheme(id)}
                className="gap-1.5"
              >
                <Icon className="h-4 w-4" />
                {label}
              </Button>
            ))}
          </div>
        </section>

        <section className="p-4">
          <h2 className="mb-3 text-sm font-semibold text-muted-foreground">
            Verification
          </h2>
          <Link
            href="/settings/verification"
            className="flex items-center gap-3 rounded-xl border border-border p-4 transition-colors hover:bg-accent/40"
          >
            <ShieldCheck className="h-6 w-6 text-sky-500" />
            <div>
              <p className="font-semibold">
                {userDetails?.isVerified ? "Verified account" : "Get verified"}
              </p>
              <p className="text-sm text-muted-foreground">
                Apply for personal or business verification
              </p>
            </div>
          </Link>
        </section>

        <section className="p-4">
          <Button
            variant="destructive"
            className="w-full"
            onClick={() => signOut({ redirectUrl: "/sign-in" })}
          >
            Sign out
          </Button>
        </section>
      </div>
    </>
  );
}
