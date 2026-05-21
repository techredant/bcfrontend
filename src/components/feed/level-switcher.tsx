"use client";

import { useUserStore } from "@/stores/userStore";
import type { Level } from "@/types/user";
import { cn } from "@/lib/utils";

export function LevelSwitcher() {
  const userDetails = useUserStore((s) => s.userDetails);
  const currentLevel = useUserStore((s) => s.currentLevel);
  const setCurrentLevel = useUserStore((s) => s.setCurrentLevel);

  const options: Level[] = [];
  if (userDetails?.home)
    options.push({ type: "home", value: userDetails.home });
  if (userDetails?.county)
    options.push({ type: "county", value: userDetails.county });
  if (userDetails?.constituency)
    options.push({
      type: "constituency",
      value: userDetails.constituency,
    });
  if (userDetails?.ward)
    options.push({ type: "ward", value: userDetails.ward });

  if (options.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-2 border-b border-border px-4 py-3">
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
              "rounded-full px-4 py-1.5 text-sm font-medium capitalize transition-all",
              active
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground hover:bg-accent",
            )}
          >
            {level.type}: {level.value}
          </button>
        );
      })}
    </div>
  );
}
