"use client";

import { useAuth } from "@/providers/auth-provider";
import { ProfileView } from "@/components/profile/profile-view";

export default function OwnProfilePage() {
  const { userId } = useAuth();
  if (!userId) return null;
  return <ProfileView clerkId={userId} isOwnProfile />;
}
