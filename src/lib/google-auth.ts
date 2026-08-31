import { API_PUBLIC_URL } from "@/constants/api";
import { buildApiHeaders } from "@/lib/api-headers";
import type { OnboardingMeta } from "@/lib/onboarding";

/** Browser hits the Next.js proxy (same origin). Server still uses the API host. */
function authUrl(path: "/api/auth/google" | "/api/auth/me"): string {
  if (typeof window !== "undefined") return path;
  return `${API_PUBLIC_URL}${path}`;
}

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

export function unreachableApiError(err: unknown): Error {
  const msg = err instanceof Error ? err.message : String(err);
  if (/failed to fetch|networkerror|load failed/i.test(msg)) {
    return new Error(
      `Can't reach the API at ${API_PUBLIC_URL}. Check that the server is up and allows this site.`,
    );
  }
  return err instanceof Error ? err : new Error(msg || "Request failed");
}

export async function exchangeGoogleIdToken(
  idToken: string,
): Promise<GoogleAuthResponse> {
  let res: Response;
  try {
    res = await fetch(authUrl("/api/auth/google"), {
      method: "POST",
      headers: buildApiHeaders(null, { "Content-Type": "application/json" }),
      body: JSON.stringify({ idToken }),
    });
  } catch (err) {
    throw unreachableApiError(err);
  }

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
