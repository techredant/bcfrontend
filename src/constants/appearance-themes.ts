export type AppearanceThemeId =
  | "system"
  | "light"
  | "dark"
  | "black"
  | "midnight"
  | "ocean"
  | "forest"
  | "sunset"
  | "rose"
  | "aurora"
  | "ember";

export type AppearanceSwatch = {
  id: AppearanceThemeId;
  label: string;
  colors: readonly string[];
};

/** Matches Android ThemeSwatches / status compose hexes. */
export const APPEARANCE_THEMES: readonly AppearanceSwatch[] = [
  { id: "system", label: "System", colors: ["#F8FAFC", "#0B1120"] },
  { id: "light", label: "Light", colors: ["#F8FAFC"] },
  { id: "dark", label: "Dark", colors: ["#0B1120"] },
  { id: "black", label: "Black", colors: ["#000000"] },
  { id: "midnight", label: "Midnight", colors: ["#020617"] },
  { id: "ocean", label: "Ocean", colors: ["#0EA5E9", "#38BDF8"] },
  { id: "forest", label: "Forest", colors: ["#11998E", "#38EF7D"] },
  { id: "sunset", label: "Sunset", colors: ["#FB923C", "#24120E"] },
  { id: "rose", label: "Rose", colors: ["#E91E63", "#F48FB1"] },
  { id: "aurora", label: "Aurora", colors: ["#667EEA", "#764BA2"] },
  { id: "ember", label: "Ember", colors: ["#FF9800", "#FFCC02"] },
] as const;

export const NEXT_THEME_IDS = APPEARANCE_THEMES.filter((t) => t.id !== "system").map(
  (t) => t.id,
);

export function appearanceSwatchBackground(colors: readonly string[]): string {
  if (colors.length >= 2) {
    return `linear-gradient(135deg, ${colors[0]}, ${colors[1]})`;
  }
  return colors[0] ?? "#0B1120";
}

/** Color themes (and Black) count as dark for Stream Chat and civic chips. */
export function appearanceIsDark(
  theme: string | undefined,
  resolvedTheme: string | undefined,
): boolean {
  if (theme === "light") return false;
  if (theme === "system" || !theme) return resolvedTheme !== "light";
  return theme !== "light";
}
