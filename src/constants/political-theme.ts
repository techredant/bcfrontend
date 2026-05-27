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
