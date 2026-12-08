"use client";

import { useUserStore } from "@/stores/userStore";
import type { Level } from "@/types/user";
import { cn } from "@/lib/utils";
import { isPersonalAccount, hasKenyaFeedLevels, hasEacFeedLevels } from "@/lib/onboarding";
import { eacLabels } from "@/lib/eac-geo";

const LEVEL_LABELS: Record<string, string> = {
  home: "Home",
  county: "County",
  constituency: "Constituency",
  ward: "Ward",
};

export function LevelSwitcher({ variant = "tabs" }: { variant?: "tabs" | "pills" }) {
  const userDetails = useUserStore((s) => s.userDetails);
  const currentLevel = useUserStore((s) => s.currentLevel);
  const setCurrentLevel = useUserStore((s) => s.setCurrentLevel);
  const showKenyaLevels =
    isPersonalAccount(userDetails?.accountType) &&
    hasKenyaFeedLevels(userDetails?.country);
  const showEacLevels =
    isPersonalAccount(userDetails?.accountType) &&
    hasEacFeedLevels(userDetails?.country);
  const eac = eacLabels(userDetails?.country);
  const levelLabel = (type: string) => {
    if (type === "admin1") return eac?.admin1 ?? "Area";
    if (type === "admin2") return eac?.admin2 ?? "Area";
    if (type === "admin3") return eac?.admin3 ?? "Area";
    return LEVEL_LABELS[type] ?? type;
  };

  const options: Level[] = [];
  if (userDetails?.home)
    options.push({ type: "home", value: userDetails.home });
  else options.push({ type: "home", value: "Home" });

  if (showKenyaLevels) {
    if (userDetails?.county)
      options.push({ type: "county", value: userDetails.county });
    if (userDetails?.constituency)
      options.push({
        type: "constituency",
        value: userDetails.constituency,
      });
    if (userDetails?.ward)
      options.push({ type: "ward", value: userDetails.ward });
  } else if (showEacLevels) {
    if (userDetails?.county)
      options.push({ type: "admin1", value: userDetails.county });
    if (userDetails?.constituency)
      options.push({ type: "admin2", value: userDetails.constituency });
    if (userDetails?.ward)
      options.push({ type: "admin3", value: userDetails.ward });
  }

  if (options.length === 0) return null;

  if (variant === "pills") {
    return (
      <div className="flex flex-wrap gap-2 px-4 py-2">
        {options.map((level) => {
          const active =
            currentLevel?.type === level.type &&
            currentLevel?.value === level.value;
          return (
            <button
              key={`${level.type}-${level.value}`}
              type="button"
              onClick={() => setCurrentLevel(level)}
              className={cn(
                "rounded-full px-3 py-1 text-xs font-semibold transition-all",
                active
                  ? "bg-primary/15 text-primary"
                  : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
              )}
            >
              {levelLabel(level.type)}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      className="flex overflow-x-auto px-2 scrollbar-none"
      role="tablist"
      aria-label="Community level"
    >
      {options.map((level) => {
        const active =
          currentLevel?.type === level.type &&
          currentLevel?.value === level.value;
        const label = levelLabel(level.type);
        return (
          <button
            key={`${level.type}-${level.value}`}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => setCurrentLevel(level)}
            className={cn(
              "relative shrink-0 px-4 py-2 text-sm font-semibold transition-colors",
              active
                ? "text-foreground"
                : "text-muted-foreground hover:text-foreground/80",
            )}
          >
            <span className="block max-w-[140px] truncate">
              {label}
            </span>
            {level.type !== "home" ? (
              <span className="mt-0.5 block truncate text-[11px] font-normal opacity-70">
                {level.value}
              </span>
            ) : null}
            {active && (
              <span className="absolute bottom-0 left-1/2 h-0.5 w-8 -translate-x-1/2 rounded-full bg-primary" />
            )}
          </button>
        );
      })}
    </div>
  );
}
