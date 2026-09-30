"use client";

import { useCallback, useEffect } from "react";
import { useAuth, useUser } from "@/providers/auth-provider";
import { apiGet } from "@/lib/api";
import { CACHE_TTL, setCached, shouldRefetchOnFocus } from "@/lib/stale-fetch";
import { useUserStore } from "@/stores/userStore";
import { shouldLockFeedToHome } from "@/lib/onboarding";
import type { AppUser, Level } from "@/types/user";

function deriveInitialLevel(user: AppUser): Level {
  // Non-personal and non-Kenya personal accounts are locked to National Home.
  if (shouldLockFeedToHome(user.accountType, user.country)) {
    return { type: "home", value: user.home || "Home" };
  }
  if (user.home) return { type: "home", value: user.home };
  if (user.county) return { type: "county", value: user.county };
  if (user.constituency)
    return { type: "constituency", value: user.constituency };
  return { type: "ward", value: user.ward || "ward" };
}

export function useAppUser() {
  const { user, isLoaded } = useUser();
  const { getToken } = useAuth();
  const {
    userDetails,
    isLoadingUser,
    currentLevel,
    setUserDetails,
    setLoadingUser,
    setCurrentLevel,
    updateUserDetails,
  } = useUserStore();

  const refreshUser = useCallback(async () => {
    if (!user?.id) return;
    setLoadingUser(true);
    try {
      const token = await getToken();
      const data = await apiGet<AppUser>(`/api/users/${user.id}`, token);
      setCached(`app-user:${user.id}`, data);
      setUserDetails(data);
      if (!currentLevel) {
        setCurrentLevel(deriveInitialLevel(data));
      } else if (
        shouldLockFeedToHome(data.accountType, data.country) &&
        currentLevel.type !== "home"
      ) {
        setCurrentLevel({ type: "home", value: data.home || "Home" });
      }
    } catch (err) {
      console.error("Failed to load user:", err);
    } finally {
      setLoadingUser(false);
    }
  }, [
    user?.id,
    getToken,
    setUserDetails,
    setLoadingUser,
    setCurrentLevel,
    currentLevel,
  ]);

  useEffect(() => {
    if (isLoaded && user?.id) {
      void refreshUser();
    }
  }, [isLoaded, user?.id, refreshUser]);

  useEffect(() => {
    const onFocus = () => {
      if (!user?.id) return;
      const key = `app-user:${user.id}`;
      if (shouldRefetchOnFocus(key, CACHE_TTL.user)) {
        void refreshUser();
      }
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [user?.id, refreshUser]);

  return {
    authUser: user,
    userDetails,
    isLoadingUser,
    currentLevel,
    refreshUser,
    updateUserDetails,
    switchLevel: setCurrentLevel,
  };
}
