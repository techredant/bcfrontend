"use client";

import Link from "next/link";
import { UserButton, useClerk, useUser } from "@clerk/nextjs";
import { ShieldCheck } from "lucide-react";
import { useUserStore } from "@/stores/userStore";
import { accountDisplayName, accountNickname } from "@/lib/account-display";
import { AccountAvatar } from "@/components/shared/account-avatar";
import { AppearancePicker } from "@/components/layout/appearance-picker";
import { Button } from "@/components/ui/button";
export default function SettingsPage() {
  const { signOut } = useClerk();
  const { user: clerkUser } = useUser();
  const userDetails = useUserStore((s) => s.userDetails);
  const name = accountDisplayName(userDetails, clerkUser);
  const nickname = accountNickname(userDetails, clerkUser);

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
          <div className="flex items-center gap-4">
            <AccountAvatar size="lg" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{name}</p>
              <p className="text-sm text-muted-foreground">{nickname}</p>
              <Link
                href="/profile"
                className="mt-1 inline-block text-sm font-medium text-primary hover:underline"
              >
                View profile
              </Link>
            </div>
            <div className="shrink-0">
              <UserButton
                appearance={{
                  elements: { avatarBox: "h-10 w-10" },
                }}
              />
              <p className="mt-1 max-w-[72px] text-center text-[10px] text-muted-foreground">
                Edit photo
              </p>
            </div>
          </div>
        </section>

        <section className="p-4">
          <h2 className="mb-3 text-sm font-semibold text-muted-foreground">
            Appearance
          </h2>
          <AppearancePicker />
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
