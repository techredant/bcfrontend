"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Moon, Sun, Monitor } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

type AppearancePickerProps = {
  className?: string;
  compact?: boolean;
};

export function AppearancePicker({
  className,
  compact = false,
}: AppearancePickerProps) {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const options = [
    { id: "light", icon: Sun, label: "Light" },
    { id: "dark", icon: Moon, label: "Dark" },
    { id: "system", icon: Monitor, label: "System" },
  ] as const;

  return (
    <div
      className={cn(
        "flex gap-2",
        compact ? "flex-wrap" : "flex-row",
        className,
      )}
    >
      {options.map(({ id, icon: Icon, label }) => (
        <Button
          key={id}
          type="button"
          variant={mounted && theme === id ? "default" : "outline"}
          size={compact ? "sm" : "sm"}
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
