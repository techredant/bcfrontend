"use client";

import { useEffect } from "react";
import { useAuth } from "@clerk/nextjs";
import { useAppUser } from "@/hooks/useAppUser";
import { useNotificationsBootstrap } from "@/hooks/useNotifications";
import { useSocket } from "@/hooks/useSocket";
import { requestBrowserNotificationPermission } from "@/lib/browser-notifications";

/** Loads Mongo user profile + Socket.IO rooms (same events as mobile). */
export function AppBootstrap({ children }: { children: React.ReactNode }) {
  const { userId, isLoaded } = useAuth();
  useAppUser();
  useNotificationsBootstrap();
  useSocket(isLoaded ? userId : null);

  useEffect(() => {
    void requestBrowserNotificationPermission();
  }, []);

  return <>{children}</>;
}
