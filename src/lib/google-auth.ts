import { API_PUBLIC_URL } from "@/constants/api";
import type { OnboardingMeta } from "@/lib/onboarding";

export type AuthSessionUser = {
  clerkId: string;
  email: string;
  firstName: string;
  lastName: string;
  image: string | null;
  nickName: string;
  accountType: string;
  county: string | null;
  constituency: string | null;
  ward: string | null;
  hasCompletedName: boolean;
  onboardingComplete: boolean;
  displayName: string;
};

export type GoogleAuthResponse = {
  token: string;
  user: AuthSessionUser;
  isNewUser: boolean;
};

export async function exchangeGoogleIdToken(
  idToken: string,
): Promise<GoogleAuthResponse> {
  const res = await fetch(`${API_PUBLIC_URL}/api/auth/google`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idToken }),
  });

  const data = (await res.json().catch(() => ({}))) as GoogleAuthResponse & {
    message?: string;
    code?: string;
  };

  if (!res.ok) {
    if (data.code === "ACCOUNT_BANNED" || res.status === 403) {
      throw new Error(
        data.message ||
          "Your account has been permanently banned and cannot sign in.",
      );
    }
    throw new Error(data.message || "Google sign-in failed");
  }

  if (!data.token || !data.user?.clerkId) {
    throw new Error("Invalid auth response from server");
  }

  return data;
}

export function sessionUserToOnboardingMeta(
  user: AuthSessionUser,
): OnboardingMeta {
  return {
    hasCompletedName: user.hasCompletedName,
    onboardingComplete: user.onboardingComplete,
    myAccountType: user.accountType,
  };
}

export function sessionUserToAuthUser(user: AuthSessionUser) {
  const fullName =
    user.displayName ||
    [user.firstName, user.lastName].filter(Boolean).join(" ").trim();

  return {
    id: user.clerkId,
    imageUrl: user.image ?? undefined,
    firstName: user.firstName || undefined,
    lastName: user.lastName || undefined,
    fullName: fullName || undefined,
    primaryEmailAddress: { emailAddress: user.email },
    unsafeMetadata: sessionUserToOnboardingMeta(user),
  };
}
