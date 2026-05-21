"use client";

import { useCallback, useEffect } from "react";
import { useAuth, useUser } from "@clerk/nextjs";
import { apiGet } from "@/lib/api";
import { useUserStore } from "@/stores/userStore";
import type { AppUser, Level } from "@/types/user";

function deriveInitialLevel(user: AppUser): Level {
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
      setUserDetails({
        ...data,
        image: user.imageUrl ?? data.image,
        firstName: data.firstName ?? user.firstName ?? undefined,
        lastName: data.lastName ?? user.lastName ?? undefined,
      });
      if (!currentLevel) {
        setCurrentLevel(deriveInitialLevel(data));
      }
    } catch (err) {
      console.error("Failed to load user:", err);
    } finally {
      setLoadingUser(false);
    }
  }, [
    user?.id,
    user?.imageUrl,
    user?.firstName,
    user?.lastName,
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
  }, [isLoaded, user?.id, user?.imageUrl, user?.firstName, user?.lastName, refreshUser]);

  useEffect(() => {
    const onFocus = () => {
      if (user?.id) void refreshUser();
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [user?.id, refreshUser]);

  return {
    clerkUser: user,
    userDetails,
    isLoadingUser,
    currentLevel,
    refreshUser,
    updateUserDetails,
    switchLevel: setCurrentLevel,
  };
}
