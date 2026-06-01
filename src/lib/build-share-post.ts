import type { AppUser } from "@/types/user";
import type { Post } from "@/types/post";

export type ShareType = "recast" | "recite";

export function isTempPostId(id: string | undefined): boolean {
  return String(id ?? "").startsWith("temp-");
}

export function buildOptimisticSharePost({
  type,
  tempId,
  userDetails,
  sourcePost,
  quote,
}: {
  type: ShareType;
  tempId: string;
  userDetails: AppUser;
  sourcePost: Post;
  quote?: string | null;
}): Post {
  const sourceUser = sourcePost.user ?? {};
  const now = new Date().toISOString();
  const reciteMedia = (sourcePost.reciteMedia as string[] | undefined) ?? sourcePost.media;

  return {
    _id: tempId,
    userId: userDetails.clerkId,
    user: {
      clerkId: userDetails.clerkId,
      firstName: userDetails.firstName,
      lastName: userDetails.lastName,
      nickName: userDetails.nickName,
      companyName: userDetails.companyName,
      image: userDetails.image,
      isVerified: userDetails.isVerified,
    },
    type,
    caption: sourcePost.caption ?? "",
    quote: quote ?? null,
    media: sourcePost.media ?? [],
    reciteMedia,
    levelType: sourcePost.levelType,
    levelValue: sourcePost.levelValue,
    originalPostId: sourcePost._id,
    reciteUserId: sourceUser.clerkId ?? (sourcePost.userId as string | undefined),
    reciteFirstName: sourceUser.firstName ?? sourceUser.companyName ?? "",
    reciteLastName: sourceUser.lastName ?? "",
    reciteNickName: sourceUser.nickName ?? "",
    reciteImage: sourceUser.image ?? "",
    reciteCompanyName: sourceUser.companyName ?? "",
    likes: [],
    views: 0,
    recastCount: 0,
    reciteCount: 0,
    quoteCount: 0,
    commentCount: 0,
    createdAt: now,
  };
}
