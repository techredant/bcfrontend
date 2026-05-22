import { getLiveProfileFields } from "@/lib/account-display";
import { buildStreamDisplayName, upsertStreamUser } from "@/lib/stream";
import type { ChatMemberProfile } from "@/lib/stream";
import type { AppUser } from "@/types/user";

export function streamProfileFromUser(
  user: AppUser,
): { name: string; image?: string } {
  const fields = getLiveProfileFields(user);
  const name = buildStreamDisplayName({
    clerkId: user.clerkId,
    firstName: fields?.firstName,
    lastName: fields?.lastName,
    companyName: fields?.companyName,
    nickName: fields?.nickName,
  });
  return { name, image: fields?.image ?? undefined };
}

export function chatMemberProfileFromUser(user: AppUser): ChatMemberProfile {
  const { name, image } = streamProfileFromUser(user);
  return { clerkId: user.clerkId, name, image };
}

export async function syncUserToStreamBackend(user: AppUser): Promise<void> {
  const { name, image } = streamProfileFromUser(user);
  await upsertStreamUser({
    userId: user.clerkId,
    name,
    image,
  });
}
