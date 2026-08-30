"use client";

import { useState } from "react";
import Link from "next/link";
import { useClerk, useUser } from "@/providers/auth-provider";
import { Pencil, ShieldCheck, ShieldAlert } from "lucide-react";
import { useUserStore } from "@/stores/userStore";
import { useAppUser } from "@/hooks/useAppUser";
import { accountDisplayName, accountNickname } from "@/lib/account-display";
import { ProfileUpdateCountdown } from "@/components/profile/profile-update-countdown";
import { AccountAvatar } from "@/components/shared/account-avatar";
import { AppearancePicker } from "@/components/layout/appearance-picker";
import { EditProfileDialog } from "@/components/profile/edit-profile-dialog";
import { NotificationPreferencesPanel } from "@/components/settings/notification-preferences";
import { CallPrivacySettings } from "@/components/settings/call-privacy-settings";
import { CallHistorySettings } from "@/components/settings/call-history";
import { Button } from "@/components/ui/button";

export default function SettingsPage() {
  const { signOut } = useClerk();
  const { user: clerkUser } = useUser();
  const userDetails = useUserStore((s) => s.userDetails);
  const { refreshUser } = useAppUser();
  const [editOpen, setEditOpen] = useState(false);
  const name = accountDisplayName(userDetails, clerkUser);
  const nickname = accountNickname(userDetails, clerkUser);

  return (
    <>
      {userDetails ? (
        <EditProfileDialog
          open={editOpen}
          onOpenChange={setEditOpen}
          userDetails={userDetails}
          onUpdated={() => {
            void refreshUser();
          }}
        />
      ) : null}
      <header className="sticky top-0 z-20 border-b border-border bg-background/80 backdrop-blur-md">
        <h1 className="px-4 py-3 text-xl font-bold">Settings</h1>
      </header>
      <div className="divide-y divide-border">
        <section className="p-4">
          <h2 className="mb-3 text-sm font-semibold text-muted-foreground">
            Account
          </h2>
          {userDetails ? (
            <ProfileUpdateCountdown
              user={userDetails}
              onExpired={() => void refreshUser()}
            />
          ) : null}
          <div className="flex items-center gap-4">
            <AccountAvatar size="lg" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{name}</p>
              <p className="text-sm text-muted-foreground">{nickname}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Link
                  href="/profile"
                  className="text-sm font-medium text-primary hover:underline"
                >
                  View profile
                </Link>
                {userDetails ? (
                  <button
                    type="button"
                    onClick={() => setEditOpen(true)}
                    className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit profile
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        </section>

        <section className="p-4">
          <h2 className="mb-3 text-sm font-semibold text-muted-foreground">
            Notifications
          </h2>
          <NotificationPreferencesPanel />
        </section>

        <section className="p-4">
          <h2 className="mb-3 text-sm font-semibold text-muted-foreground">
            Privacy
          </h2>
          <CallPrivacySettings />
          <CallHistorySettings />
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
                Confirm your identity — personal, business, or government
              </p>
            </div>
          </Link>
        </section>

        <section className="p-4">
          <h2 className="mb-3 text-sm font-semibold text-muted-foreground">
            Account status
          </h2>
          <Link
            href="/settings/moderation"
            className="flex items-center gap-3 rounded-xl border border-border p-4 transition-colors hover:bg-accent/40"
          >
            <ShieldAlert className="h-6 w-6 text-amber-600" />
            <div>
              <p className="font-semibold">Moderation &amp; standing</p>
              <p className="text-sm text-muted-foreground">
                View warnings on your content and appeal if eligible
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
