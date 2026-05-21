export type PostAuthor = {
  clerkId?: string;
  firstName?: string;
  lastName?: string;
  nickName?: string;
  image?: string;
  isVerified?: boolean;
  companyName?: string;
};

export type Post = {
  _id: string;
  text?: string;
  caption?: string;
  media?: string[];
  levelType?: string;
  levelValue?: string;
  user?: PostAuthor;
  likes?: string[];
  recasts?: string[];
  recites?: string[];
  recastCount?: number;
  quoteCount?: number;
  views?: number;
  commentCount?: number;
  createdAt?: string;
  updatedAt?: string;
  isRecast?: boolean;
  originalPost?: Post;
  [key: string]: unknown;
};
