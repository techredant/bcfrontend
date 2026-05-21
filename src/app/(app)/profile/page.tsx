"use client";

import { useAuth } from "@clerk/nextjs";
import { ProfileView } from "@/components/profile/profile-view";

export default function OwnProfilePage() {
  const { userId } = useAuth();
  if (!userId) return null;
  return <ProfileView clerkId={userId} isOwnProfile />;
}
