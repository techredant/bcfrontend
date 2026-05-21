"use client";

import { use } from "react";
import { useAuth } from "@clerk/nextjs";
import { ProfileView } from "@/components/profile/profile-view";

export default function UserProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { userId } = useAuth();
  return <ProfileView clerkId={id} isOwnProfile={userId === id} />;
}
