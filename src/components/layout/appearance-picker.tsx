"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Moon, Sun, Monitor } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  APPEARANCE_THEMES,
  appearanceSwatchBackground,
  type AppearanceThemeId,
} from "@/constants/appearance-themes";

type AppearancePickerProps = {
  className?: string;
  compact?: boolean;
};

const COMPACT_OPTIONS = [
  { id: "light", icon: Sun, label: "Light" },
  { id: "dark", icon: Moon, label: "Dark" },
  { id: "system", icon: Monitor, label: "System" },
] as const;

export function AppearancePicker({
  className,
  compact = false,
}: AppearancePickerProps) {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (compact) {
    return (
      <div className={cn("flex flex-wrap gap-2", className)}>
        {COMPACT_OPTIONS.map(({ id, icon: Icon, label }) => (
          <Button
            key={id}
            type="button"
            variant={mounted && theme === id ? "default" : "outline"}
            size="sm"
            onClick={() => setTheme(id)}
            className="gap-1.5"
            aria-pressed={mounted ? theme === id : false}
          >
            <Icon className="h-4 w-4" />
            {label}
          </Button>
        ))}
      </div>
    );
  }

  return (
    <div className={cn("flex flex-wrap gap-3", className)}>
      {APPEARANCE_THEMES.map(({ id, label, colors }) => {
        const selected = mounted && theme === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => setTheme(id)}
            aria-label={label}
            aria-pressed={selected}
            className="flex w-12 flex-col items-center gap-1"
          >
            <span
              className={cn(
                "h-10 w-10 shrink-0 rounded-full border",
                selected ? "border-2 border-primary" : "border-border",
              )}
              style={{ background: appearanceSwatchBackground(colors) }}
            />
            <span
              className={cn(
                "w-full truncate text-center text-[10px] font-medium",
                selected ? "text-primary" : "text-muted-foreground",
              )}
            >
              {label}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export type { AppearanceThemeId };
