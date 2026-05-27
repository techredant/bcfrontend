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
  group?: Pick<StatusGroup, "firstName" | "lastName" | "companyName" | "image">,
): string {
  const image = (latest?.image || group?.image || "").trim();
  if (image) return image;

  const label = statusDisplayName(latest, group);
  const seed =
    label === "Member" ? "?" : encodeURIComponent(label.replace(/^@/, ""));
  return `https://ui-avatars.com/api/?name=${seed}&background=3797F0&color=fff`;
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

export function statusDisplayName(
  latest: StatusDocument | null,
  group?: Pick<
    StatusGroup,
    "firstName" | "lastName" | "companyName" | "nickName"
  >,
): string {
  const first = (latest?.firstName || group?.firstName || "").trim();
  const last = (latest?.lastName || group?.lastName || "").trim();
  const company = (latest?.companyName || group?.companyName || "").trim();
  const nick = (latest?.nickName || group?.nickName || "").trim();

  if (first && last) return `${first} ${last}`;
  if (first) return first;
  if (company) return company;
  if (nick) return nick.startsWith("@") ? nick : `@${nick.replace(/^@+/, "")}`;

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
