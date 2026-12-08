export type OnboardingMeta = {
  hasCompletedName?: boolean;
  onboardingComplete?: boolean;
  myAccountType?: string;
};

export type OnboardingDestination =
  | "/sign-in"
  | "/onboarding/name"
  | "/onboarding/location"
  | "/home";

export const ACCOUNT_TYPE_OPTIONS = [
  "Personal Account",
  "Business Account",
  "Non-profit and Community Account",
  "Public Figure Account",
  "Media and Publisher Account",
  "News and Media Outlet",
  "E-commerce and Retail Account",
  "Entertainment and Event Account",
] as const;

export function getOnboardingMeta(
  user:
    | { unsafeMetadata?: Record<string, unknown> }
    | null
    | undefined,
): OnboardingMeta {
  return (user?.unsafeMetadata ?? {}) as OnboardingMeta;
}

export function getOnboardingMetaFromUser(
  user: { unsafeMetadata?: Record<string, unknown> } | null | undefined,
): OnboardingMeta {
  return getOnboardingMeta(user);
}

export function onboardingMetaFromSessionUser(user: {
  hasCompletedName?: boolean;
  onboardingComplete?: boolean;
  accountType?: string;
}): OnboardingMeta {
  return {
    hasCompletedName: user.hasCompletedName,
    onboardingComplete: user.onboardingComplete,
    myAccountType: user.accountType,
  };
}

export function isPersonalAccount(accountType?: string) {
  return accountType === "Personal Account";
}

/** IEBC county / constituency / ward feeds exist only for Kenya. */
export function hasKenyaFeedLevels(country?: string | null) {
  return (country ?? "").trim().toLowerCase() === "kenya";
}

/** Personal accounts in the seven non-Kenya EAC countries use admin1/admin2/admin3. */
export function hasEacFeedLevels(country?: string | null) {
  const key = (country ?? "").trim().toLowerCase();
  return (
    key === "uganda" ||
    key === "tanzania" ||
    key === "rwanda" ||
    key === "burundi" ||
    key === "south sudan" ||
    key === "somalia" ||
    key === "democratic republic of the congo" ||
    key === "democratic republic of congo" ||
    key === "dr congo" ||
    key === "drc"
  );
}

/** Non-personal accounts, and personal accounts outside Kenya and the EAC hierarchy, stay on Home. */
export function shouldLockFeedToHome(
  accountType?: string | null,
  country?: string | null,
) {
  return (
    !isPersonalAccount(accountType ?? undefined) ||
    (!hasKenyaFeedLevels(country) && !hasEacFeedLevels(country))
  );
}

export function resolveOnboardingRoute(
  isSignedIn: boolean,
  meta: OnboardingMeta,
): OnboardingDestination {
  if (!isSignedIn) return "/sign-in";

  if (!meta.hasCompletedName) return "/onboarding/name";

  if (isPersonalAccount(meta.myAccountType) && !meta.onboardingComplete) {
    return "/onboarding/location";
  }

  return "/home";
}
