"use client";

import { useAuth } from "@clerk/nextjs";
import { useAppUser } from "@/hooks/useAppUser";
import { useSocket } from "@/hooks/useSocket";

/** Loads Mongo user profile + Socket.IO rooms (same events as mobile). */
export function AppBootstrap({ children }: { children: React.ReactNode }) {
  const { userId, isLoaded } = useAuth();
  useAppUser();
  useSocket(isLoaded ? userId : null);
  return <>{children}</>;
}
