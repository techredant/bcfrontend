"use client";

import { GoogleLogin, type CredentialResponse } from "@react-oauth/google";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AuthScreenGuard } from "@/components/auth/auth-screen-guard";
import { useAuth } from "@/providers/auth-provider";
import {
  onboardingMetaFromSessionUser,
  resolveOnboardingRoute,
} from "@/lib/onboarding";

function GoogleSignInButton() {
  const router = useRouter();
  const { signInWithGoogleIdToken } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim() ?? "";

  if (!clientId) {
    return (
      <div className="flex w-full max-w-sm flex-col items-center gap-3 rounded-2xl border border-border bg-card p-8 text-center shadow-sm">
        <h1 className="text-lg font-semibold">Google sign-in not configured</h1>
        <p className="text-sm text-muted-foreground">
          Set <code className="text-xs">NEXT_PUBLIC_GOOGLE_WEB_CLIENT_ID</code> in
          web/.env (local) or Vercel → Environment Variables, then redeploy.
        </p>
      </div>
    );
  }

  const onSuccess = async (response: CredentialResponse) => {
    if (!response.credential) {
      setError("Google did not return a sign-in token.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const user = await signInWithGoogleIdToken(response.credential);
      router.replace(
        resolveOnboardingRoute(
          true,
          onboardingMetaFromSessionUser(user),
        ),
      );
    } catch (err) {
      const raw = err instanceof Error ? err.message : "Sign-in failed";
      setError(
        /failed to fetch|networkerror|load failed/i.test(raw)
          ? "Can't reach the Broadcast API. Restart the web app after checking NEXT_PUBLIC_API_URL."
          : raw,
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex w-full max-w-sm flex-col items-center gap-4 rounded-2xl border border-border bg-card p-8 shadow-sm">
      <img
        src="/broadcast-icon.png"
        alt="Broadcast"
        className="h-16 w-16 rounded-2xl object-cover"
      />
      <div className="text-center">
        <h1 className="text-xl font-semibold">Sign in to Broadcast</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Continue with your Google account
        </p>
      </div>
      {error ? (
        <p className="text-center text-sm text-red-500">{error}</p>
      ) : null}
      {loading ? (
        <p className="text-sm text-muted-foreground">Signing in…</p>
      ) : (
        <GoogleLogin
          onSuccess={onSuccess}
          onError={() => {
            const origin =
              typeof window !== "undefined" ? window.location.origin : "this site";
            setError(
              `Google rejected this site (${origin}). In Google Cloud, open the Web client and add that exact URL under Authorized JavaScript origins.`,
            );
          }}
          useOneTap={false}
          theme="outline"
          size="large"
          shape="rectangular"
          text="continue_with"
        />
      )}
    </div>
  );
}

export default function SignInPage() {
  return (
    <AuthScreenGuard>
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <GoogleSignInButton />
      </div>
    </AuthScreenGuard>
  );
}
