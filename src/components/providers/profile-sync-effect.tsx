"use client";

import { useEffect } from "react";
import { useAuth } from "@/providers/auth-provider";
import type { StreamChat } from "stream-chat";
import { chatMemberProfileFromUser, syncUserToStreamBackend } from "@/lib/user-profile-sync";
import { getLiveProfileFields } from "@/lib/account-display";
import { buildStreamDisplayName } from "@/lib/stream";
import { useChatMemberProfiles } from "@/providers/chat-member-profiles-provider";
import { useUserStore } from "@/stores/userStore";

type Props = {
  chatClient: StreamChat | null;
};

/** Keeps Stream chat, profile cache, and backend user row in sync with the global profile store. */
export function ProfileSyncEffect({ chatClient }: Props) {
  const { userId } = useAuth();
  const userDetails = useUserStore((s) => s.userDetails);
  const { upsertProfile } = useChatMemberProfiles();

  const fields = getLiveProfileFields(userDetails);
  const firstName = fields?.firstName;
  const lastName = fields?.lastName;
  const companyName = fields?.companyName;
  const nickName = fields?.nickName;
  const image = fields?.image;

  useEffect(() => {
    if (!userId || !userDetails || userDetails.clerkId !== userId) return;

    upsertProfile(chatMemberProfileFromUser(userDetails));

    if (chatClient) {
      const name = buildStreamDisplayName({
        clerkId: userId,
        firstName,
        lastName,
        companyName,
        nickName,
      });
      void chatClient
        .partialUpdateUser({
          id: userId,
          set: { name, image },
        })
        .catch(() => {});
    }

    void syncUserToStreamBackend(userDetails).catch(() => {});
  }, [
    userId,
    userDetails,
    chatClient,
    upsertProfile,
    firstName,
    lastName,
    companyName,
    nickName,
    image,
  ]);

  return null;
}
