"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { GoogleOAuthProvider } from "@react-oauth/google";
import { buildApiHeaders } from "@/lib/api-headers";
import {
  clearStoredToken,
  getStoredToken,
  setStoredToken,
} from "@/lib/auth-storage";
import {
  exchangeGoogleIdToken,
  sessionUserToAuthUser,
  sessionUserToOnboardingMeta,
  unreachableApiError,
  type AuthSessionUser,
} from "@/lib/google-auth";
import type { OnboardingMeta } from "@/lib/onboarding";

export type AuthUser = {
  id: string;
  imageUrl?: string;
  firstName?: string;
  lastName?: string;
  fullName?: string;
  username?: string;
  primaryEmailAddress?: { emailAddress?: string };
  unsafeMetadata?: OnboardingMeta;
  update: (data: { unsafeMetadata: OnboardingMeta }) => Promise<void>;
};

type AuthContextValue = {
  isLoaded: boolean;
  isSignedIn: boolean;
  userId: string | null;
  getToken: () => Promise<string | null>;
  signInWithGoogleIdToken: (idToken: string) => Promise<AuthSessionUser>;
  signOut: (options?: { redirectUrl?: string }) => Promise<void>;
  refreshSession: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

const UserContext = createContext<{ user: AuthUser | null; isLoaded: boolean }>({
  user: null,
  isLoaded: false,
});

function AuthProviderInner({ children }: { children: ReactNode }) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [sessionUser, setSessionUser] = useState<AuthSessionUser | null>(null);
  const [metadataOverride, setMetadataOverride] = useState<OnboardingMeta | null>(
    null,
  );

  const hydrateFromToken = useCallback(async (token: string) => {
    let res: Response;
    try {
      res = await fetch("/api/auth/me", {
        headers: buildApiHeaders(token),
      });
    } catch (err) {
      throw unreachableApiError(err);
    }
    if (!res.ok) {
      clearStoredToken();
      setSessionUser(null);
      return;
    }
    const data = (await res.json()) as { user: AuthSessionUser };
    setSessionUser(data.user);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const token = getStoredToken();
        if (token) {
          await hydrateFromToken(token);
        }
      } catch {
        clearStoredToken();
        setSessionUser(null);
      } finally {
        if (!cancelled) setIsLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [hydrateFromToken]);

  const signInWithGoogleIdToken = useCallback(async (idToken: string) => {
    const data = await exchangeGoogleIdToken(idToken);
    setStoredToken(data.token);
    setSessionUser(data.user);
    setMetadataOverride(null);
    return data.user;
  }, []);

  const signOut = useCallback(async (options?: { redirectUrl?: string }) => {
    clearStoredToken();
    setSessionUser(null);
    setMetadataOverride(null);
    if (options?.redirectUrl && typeof window !== "undefined") {
      window.location.href = options.redirectUrl;
    }
  }, []);

  const refreshSession = useCallback(async () => {
    const token = getStoredToken();
    if (!token) return;
    await hydrateFromToken(token);
  }, [hydrateFromToken]);

  const getToken = useCallback(async () => getStoredToken(), []);

  const authValue = useMemo<AuthContextValue>(
    () => ({
      isLoaded,
      isSignedIn: Boolean(sessionUser),
      userId: sessionUser?.clerkId ?? null,
      getToken,
      signInWithGoogleIdToken,
      signOut,
      refreshSession,
    }),
    [
      isLoaded,
      sessionUser,
      getToken,
      signInWithGoogleIdToken,
      signOut,
      refreshSession,
    ],
  );

  const updateUserMetadata = useCallback(
    async (data: { unsafeMetadata: OnboardingMeta }) => {
      setMetadataOverride(data.unsafeMetadata);
      if (sessionUser) {
        setSessionUser({
          ...sessionUser,
          hasCompletedName:
            data.unsafeMetadata.hasCompletedName ??
            sessionUser.hasCompletedName,
          onboardingComplete:
            data.unsafeMetadata.onboardingComplete ??
            sessionUser.onboardingComplete,
          accountType:
            data.unsafeMetadata.myAccountType ?? sessionUser.accountType,
        });
      }
    },
    [sessionUser],
  );

  const authUser = useMemo<AuthUser | null>(() => {
    if (!sessionUser) return null;
    const base = sessionUserToAuthUser(sessionUser);
    const meta = metadataOverride ?? base.unsafeMetadata;
    return {
      ...base,
      unsafeMetadata: meta,
      update: updateUserMetadata,
    };
  }, [sessionUser, metadataOverride, updateUserMetadata]);

  const userValue = useMemo(
    () => ({ user: authUser, isLoaded }),
    [authUser, isLoaded],
  );

  return (
    <AuthContext.Provider value={authValue}>
      <UserContext.Provider value={userValue}>{children}</UserContext.Provider>
    </AuthContext.Provider>
  );
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? "";
  return (
    <GoogleOAuthProvider clientId={clientId}>
      <AuthProviderInner>{children}</AuthProviderInner>
    </GoogleOAuthProvider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}

export function useUser() {
  const ctx = useContext(UserContext);
  if (!ctx) {
    throw new Error("useUser must be used within AuthProvider");
  }
  return ctx;
}

export function useClerk() {
  const { signOut } = useAuth();
  return { signOut };
}

export { sessionUserToOnboardingMeta };
