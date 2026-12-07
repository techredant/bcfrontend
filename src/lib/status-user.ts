export type StatusViewRow = {
  userId: string;
  viewedAt?: string;
  firstName?: string;
  lastName?: string;
  nickName?: string;
  companyName?: string;
  image?: string;
};

export type StatusDocument = {
  _id: string;
  userId: string;
  firstName?: string;
  lastName?: string;
  companyName?: string;
  nickName?: string;
  image?: string;
  caption?: string;
  media?: string[];
  backgroundColor?: string;
  views?: StatusViewRow[];
  likes?: string[];
  createdAt?: string;
};

export function displayNameFromView(v: Partial<StatusViewRow>): string {
  const fn = (v.firstName ?? "").trim();
  const ln = (v.lastName ?? "").trim();
  const full = [fn, ln].filter(Boolean).join(" ").trim();
  if (full.length) return full;

  const nick = (v.nickName ?? "").trim();
  if (nick.length) return nick;

  const company = (v.companyName ?? "").trim();
  if (company.length) return company;

  const id = v.userId ?? "";
  if (id.length >= 4) return `User ···${id.slice(-4)}`;
  return "User";
}

export function statusAvatarUri(
  latest: StatusDocument | null,
  group?: Pick<StatusGroup, "firstName" | "companyName" | "image">,
): string {
  const image = (latest?.image || group?.image || "").trim();
  if (image) return image;

  const label = statusDisplayName(latest, group);
  const seed =
    label === "Member" ? "?" : encodeURIComponent(label.replace(/^@/, ""));
  return `https://ui-avatars.com/api/?name=${seed}&background=3797F0&color=fff`;
}

export type StatusProfileLookup = {
  selfUserId?: string | null;
  selfImage?: string | null;
  posts?: Array<{
    userId?: string;
    user?: { clerkId?: string; image?: string };
  }>;
};

/** Match PostCard: prefer live feed user.image over status snapshot. */
export function pickProfileImageFromPosts(
  userId: string,
  posts?: StatusProfileLookup["posts"],
): string | undefined {
  if (!userId || !posts?.length) return undefined;

  for (const post of posts) {
    const authorId = post.user?.clerkId ?? post.userId;
    if (!authorId || String(authorId) !== String(userId)) continue;
    const img = (post.user?.image ?? "").trim();
    if (img) return img;
  }

  return undefined;
}

export function resolveStatusProfileImage(
  userId: string | undefined,
  snapshot?: Pick<StatusGroup, "firstName" | "companyName" | "image"> | null,
  lookup?: StatusProfileLookup,
): string {
  if (userId && lookup?.selfUserId && String(userId) === String(lookup.selfUserId)) {
    const self = (lookup.selfImage ?? "").trim();
    if (self) return self;
  }

  const fromPosts =
    userId && lookup?.posts
      ? pickProfileImageFromPosts(userId, lookup.posts)
      : undefined;
  if (fromPosts) return fromPosts;

  return statusAvatarUri(null, snapshot ?? undefined);
}

export type StatusGroup = {
  userId: string;
  firstName?: string;
  lastName?: string;
  companyName?: string;
  nickName?: string;
  image?: string;
  statuses: StatusDocument[];
};

/** Oldest → newest for story playback (WhatsApp order). */
export function sortStatusesForViewer(statuses: StatusDocument[]) {
  return [...statuses].sort(
    (a, b) =>
      new Date(a.createdAt ?? 0).getTime() -
      new Date(b.createdAt ?? 0).getTime(),
  );
}

export function getLatestStatus(
  statuses: StatusDocument[] | undefined,
): StatusDocument | null {
  if (!statuses?.length) return null;
  return [...statuses].sort(
    (a, b) =>
      new Date(b.createdAt ?? 0).getTime() -
      new Date(a.createdAt ?? 0).getTime(),
  )[0];
}

/** Display name for status UI — first name only, else company. */
export function statusDisplayName(
  latest: StatusDocument | null,
  group?: Pick<StatusGroup, "firstName" | "companyName">,
): string {
  const first = (latest?.firstName || group?.firstName || "").trim();
  const company = (latest?.companyName || group?.companyName || "").trim();
  if (first) return first;
  if (company) return company;
  return "Member";
}

export function enrichStatusGroup(group: StatusGroup): StatusGroup {
  const sorted = [...group.statuses].sort(
    (a, b) =>
      new Date(b.createdAt ?? 0).getTime() -
      new Date(a.createdAt ?? 0).getTime(),
  );
  const latest = sorted[0];
  return {
    ...group,
    statuses: sorted,
    firstName: latest?.firstName ?? group.firstName,
    lastName: latest?.lastName ?? group.lastName,
    companyName: latest?.companyName ?? group.companyName,
    nickName: latest?.nickName ?? group.nickName,
    image: latest?.image ?? group.image,
  };
}

export function groupStatuses(raw: StatusDocument[]): StatusGroup[] {
  const grouped = raw.reduce<Record<string, StatusGroup>>((acc, status) => {
    const key = status.userId;
    if (!acc[key]) {
      acc[key] = {
        userId: key,
        firstName: status.firstName,
        lastName: status.lastName,
        companyName: status.companyName,
        nickName: status.nickName,
        image: status.image,
        statuses: [],
      };
    }
    acc[key].statuses.push(status);
    return acc;
  }, {});

  return Object.values(grouped).map(enrichStatusGroup);
}

export function isGroupUnviewed(
  group: StatusGroup,
  viewerId: string | null,
): boolean {
  if (!viewerId) return true;
  return group.statuses.some(
    (s) =>
      !(s.views ?? []).some((v) => String(v.userId) === String(viewerId)),
  );
}
