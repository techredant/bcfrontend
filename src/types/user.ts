export type AppUser = {
  _id?: string;
  clerkId: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  nickName?: string;
  image?: string;
  coverImage?: string;
  accountType?: string;
  companyName?: string;
  country?: string;
  home?: string;
  county?: string;
  constituency?: string;
  ward?: string;
  isVerified?: boolean;
  verificationType?:
    | "personal"
    | "business"
    | "government"
    | "individual"
    | "creator"
    | "organization"
    | "official"
    | string;
  role?: "user" | "admin";
  accountStatus?: "active" | "restricted" | "suspended" | "banned" | "deleted" | string;
  followers?: string[];
  following?: string[];
  followersCount?: number;
  followingCount?: number;
  connectionsCount?: number;
  createdAt?: string;
  updatedAt?: string;
  profileUpdateAt?: string;
  pendingFirstName?: string;
  pendingLastName?: string;
  pendingCompanyName?: string;
  pendingCountry?: string;
  pendingCounty?: string;
  pendingConstituency?: string;
  pendingWard?: string;
  pendingImage?: string;
  provider?: string;
};

export type Level = {
  type: "home" | "county" | "constituency" | "ward" | string;
  value: string;
};
