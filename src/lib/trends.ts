export type TrendStatus = "new" | "rising" | "peak" | "cooling" | string | null;

export type TrendSummary = {
  key: string;
  title: string;
  category: string;
  country?: string;
  place?: string;
  languages?: string[];
  authorCount?: number;
  postCount?: number;
  commentCount?: number;
  recastCount?: number;
  growth?: number | null;
  status?: TrendStatus;
  hourly?: number[];
  excerpt?: string;
};

export type TrendPerspective = {
  postIds?: Record<string, string[]>;
  counts?: Record<string, number>;
};

export type TrendTimelineEvent = {
  at?: string;
  label?: string;
  postId?: string;
  title?: string;
};

export type TrendDetailRow = TrendSummary & {
  overview?: string;
  overviewKind?: string;
  timeline?: TrendTimelineEvent[];
  perspectives?: TrendPerspective | null;
  related?: { key: string; title: string; category?: string }[];
  questionPostId?: string | null;
};

export type TrendListResponse = {
  trends?: TrendSummary[];
  radar?: TrendSummary[];
  categories?: string[];
  personalized?: boolean;
  showing?: string;
};

export const TREND_FILTERS = [
  { id: "foryou", label: "For You" },
  { id: "worldwide", label: "Worldwide" },
  { id: "local", label: "Local" },
  { id: "africa", label: "Africa" },
  { id: "following", label: "Following" },
] as const;

export const TREND_SORTS = [
  { id: "foryou", label: "For you" },
  { id: "latest", label: "Latest" },
  { id: "discussed", label: "Most discussed" },
  { id: "recast", label: "Most recast" },
] as const;

export const PERSPECTIVES = ["supportive", "critical", "neutral", "questions"] as const;

export function trendStatusLabel(status?: TrendStatus) {
  if (!status) return null;
  return status.charAt(0).toUpperCase() + status.slice(1);
}
