export type PostAuthor = {
  clerkId?: string;
  firstName?: string;
  lastName?: string;
  nickName?: string;
  image?: string;
  isVerified?: boolean;
  verificationType?: string;
  companyName?: string;
  country?: string;
};

export type PostMention = {
  userId: string;
  nickName: string;
};

export type Post = {
  _id: string;
  type?: string;
  text?: string;
  caption?: string;
  quote?: string | null;
  media?: string[];
  reciteMedia?: string[];
  mentions?: PostMention[];
  levelType?: string;
  levelValue?: string;
  userId?: string;
  user?: PostAuthor;
  likes?: string[];
  likesCount?: number;
  likedByMe?: boolean;
  recasts?: string[];
  recites?: string[];
  recastCount?: number;
  reciteCount?: number;
  quoteCount?: number;
  views?: number;
  commentCount?: number;
  originalPostId?: string;
  reciteUserId?: string;
  reciteFirstName?: string;
  reciteLastName?: string;
  reciteNickName?: string;
  reciteCompanyName?: string;
  reciteImage?: string;
  createdAt?: string;
  updatedAt?: string;
  isRecast?: boolean;
  originalPost?: Post;
  moderationPublic?: {
    state: string;
    notice?: string;
  } | null;
  moderation?: {
    status?: string;
    userMessage?: string;
    checked?: boolean;
    reasons?: string[];
    checkedAt?: string;
  } | null;
  interactionsDisabled?: boolean;
  distributionLimited?: boolean;
  availability?: string;
  /** Set only for posts that belong to a community group. */
  groupId?: string | null;
  /** Optional topic chosen when the group post was created. */
  topic?: "tech" | "community" | "developers" | "startups" | null;
  groupLabel?: {
    id?: string;
    name?: string;
    image?: string;
    privacy?: string;
  } | null;
  [key: string]: unknown;
};
