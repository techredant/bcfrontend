import { apiGet, apiPatch, apiPost } from "@/lib/api";
import type { Post } from "@/types/post";

export type CommunityGroup = {
  _id: string;
  name: string;
  slug: string;
  description: string;
  image: string;
  coverImage?: string;
  levelType?: "ward" | "constituency" | "county" | "home";
  levelValue?: string;
  locationLabel?: string;
  category?: "tech" | "community" | "developers" | "startups";
  privacy: "public" | "private";
  joinPolicy: "open" | "request" | "invite";
  whoCanPost: "members" | "admins";
  createdBy?: string;
  memberCount: number;
  postCount: number;
  createdAt?: string;
  canPost?: boolean;
  locked?: boolean;
  membership?: { role: string; status: string } | null;
};

export type GroupMember = {
  userId: string;
  role: string;
  status: string;
  user?: {
    clerkId?: string;
    firstName?: string;
    lastName?: string;
    nickName?: string;
    companyName?: string;
    image?: string;
    isVerified?: boolean;
  };
};

export function publishGroupPost(post: Post) {
  if (typeof window === "undefined" || !post.groupId) return;
  window.dispatchEvent(new CustomEvent("broadcast-group-post", { detail: post }));
}

export function listCommunityGroups(
  token: string | null,
  params: {
    q?: string;
    mine?: boolean;
    cursor?: string;
    levelType?: string;
    levelValue?: string;
  } = {},
) {
  const search = new URLSearchParams();
  if (params.q) search.set("q", params.q);
  if (params.mine) search.set("mine", "1");
  if (params.cursor) search.set("cursor", params.cursor);
  if (params.levelType) search.set("levelType", params.levelType);
  if (params.levelValue) search.set("levelValue", params.levelValue);
  const qs = search.toString();
  return apiGet<{ groups: CommunityGroup[]; nextCursor: string | null }>(
    `/api/community-groups${qs ? `?${qs}` : ""}`,
    token,
  );
}

export function createCommunityGroup(
  token: string | null,
  body: {
    name: string;
    description?: string;
    privacy: "public" | "private";
    joinPolicy: "open" | "request" | "invite";
    whoCanPost: "members" | "admins";
    image?: string;
    coverImage?: string;
    levelType?: "ward" | "constituency" | "county" | "home";
    levelValue?: string;
    locationLabel?: string;
    category?: "tech" | "community" | "developers" | "startups";
  },
) {
  return apiPost<{ group: CommunityGroup }>("/api/community-groups", body, token);
}

export function getCommunityGroup(token: string | null, id: string) {
  return apiGet<{ group: CommunityGroup; locked: boolean }>(
    `/api/community-groups/${encodeURIComponent(id)}`,
    token,
  );
}

export function updateCommunityGroup(
  token: string | null,
  id: string,
  body: Partial<{
    name: string;
    description: string;
    privacy: "public" | "private";
    joinPolicy: "open" | "request" | "invite";
    whoCanPost: "members" | "admins";
    image: string;
  }>,
) {
  return apiPatch<{ group: CommunityGroup }>(
    `/api/community-groups/${encodeURIComponent(id)}`,
    body,
    token,
  );
}

export function joinCommunityGroup(token: string | null, id: string) {
  return apiPost<{ group: CommunityGroup; joined: boolean; pending: boolean }>(
    `/api/community-groups/${encodeURIComponent(id)}/join`,
    {},
    token,
  );
}

export function leaveCommunityGroup(token: string | null, id: string) {
  return apiPost<{ left: boolean }>(
    `/api/community-groups/${encodeURIComponent(id)}/leave`,
    {},
    token,
  );
}

export function listGroupMembers(
  token: string | null,
  id: string,
  status: "active" | "pending" = "active",
) {
  return apiGet<{ members: GroupMember[] }>(
    `/api/community-groups/${encodeURIComponent(id)}/members?status=${status}`,
    token,
  );
}

export function decideGroupMember(
  token: string | null,
  id: string,
  userId: string,
  action: "approve" | "decline" | "remove" | "promote" | "demote",
) {
  return apiPost(
    `/api/community-groups/${encodeURIComponent(id)}/members/${encodeURIComponent(userId)}`,
    { action },
    token,
  );
}

export function listGroupPosts(
  token: string | null,
  id: string,
  cursor?: string | null,
) {
  const search = new URLSearchParams({ limit: "10" });
  if (cursor) search.set("cursor", cursor);
  return apiGet<{ posts: Post[]; nextCursor: string | null; hasMore: boolean }>(
    `/api/community-groups/${encodeURIComponent(id)}/posts?${search.toString()}`,
    token,
  );
}
