/** Civic / political visual language — aligned with mobile feed */
export const PoliticalPalette = {
  navy: "#1B3A6B",
  gold: "#C9A227",
};

export function getPoliticalColors(isDark: boolean) {
  return {
    cardBg: isDark ? "#0A0A0A" : "#FFFFFF",
    cardBorder: isDark ? "#2A2A2A" : "#E8E4DC",
    chipBg: isDark ? "rgba(201,162,39,0.12)" : "rgba(27,58,107,0.08)",
    chipText: isDark ? PoliticalPalette.gold : PoliticalPalette.navy,
    actionBar: isDark ? "#141414" : "#F7F5F0",
  };
}

export function formatPostLevel(
  levelValue?: string,
  levelType?: string,
): string | null {
  if (!levelValue || levelValue.toLowerCase() === "home") return null;
  const type = levelType
    ? levelType.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
    : "Level";
  return `${type} · ${levelValue}`;
}

function titleCaseLevel(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return trimmed;
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

/** Feed header: Home, or "Narok county". */
export function feedHeaderTitle(type?: string | null, value?: string | null): string {
  if (!type || type === "home" || (value ?? "").toLowerCase() === "home") return "Home";
  return `${titleCaseLevel(value || type)} ${type}`;
}

/** Create-post audience: Home, or the place name. */
export function audienceLocationLabel(type?: string | null, value?: string | null): string {
  if (!type || type === "home" || (value ?? "").toLowerCase() === "home") return "Home";
  return titleCaseLevel(value || type);
}

/**
 * Location line on posts inside a parent feed, matching the Android app.
 * Home shows `~ Kenya` or `~ Kenya ~ Narok`. A matching level shows nothing.
 */
export function postLevelLocationLabel(options: {
  postLevelType?: string | null;
  postLevelValue?: string | null;
  viewerType?: string | null;
  viewerValue?: string | null;
  posterCountry?: string | null;
}): string | null {
  const postType = options.postLevelType?.trim().toLowerCase();
  const postValue = options.postLevelValue?.trim();
  if (!postType || !postValue || !options.viewerType) return null;

  const viewerType = options.viewerType.trim().toLowerCase();
  const viewerValue = (options.viewerValue ?? "").trim();
  const country = options.posterCountry?.trim();
  const isHomePost = postType === "home" || postValue.toLowerCase() === "home";
  const isHomeViewer = viewerType === "home" || viewerValue.toLowerCase() === "home";

  if (
    !isHomePost &&
    postType === viewerType &&
    postValue.toLowerCase() === viewerValue.toLowerCase()
  ) {
    return null;
  }

  const tilde = (...parts: string[]) =>
    parts
      .map((part) => titleCaseLevel(part))
      .filter(Boolean)
      .map((part) => `~ ${part}`)
      .join(" ");

  if (isHomePost && isHomeViewer) return country ? tilde(country) : null;
  if (isHomePost) return null;

  if (isHomeViewer && postType === "county") {
    return tilde(country || "Kenya", postValue);
  }
  if (viewerType === "county" && postType === "constituency") return tilde(postValue);
  if (viewerType === "constituency" && postType === "ward") return tilde(postValue);
  return null;
}
