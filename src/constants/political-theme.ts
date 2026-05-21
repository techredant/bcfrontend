/** Civic / political visual language — aligned with mobile feed */
export const PoliticalPalette = {
  navy: "#1B3A6B",
  gold: "#C9A227",
};

export function getPoliticalColors(isDark: boolean) {
  return {
    cardBg: isDark ? "#0A0A0A" : "#FFFFFF",
    cardBorder: isDark ? "#2A2A2A" : "#E8E4DC",
    chipText: isDark ? PoliticalPalette.gold : PoliticalPalette.navy,
    actionBar: isDark ? "#141414" : "#F7F5F0",
  };
}
