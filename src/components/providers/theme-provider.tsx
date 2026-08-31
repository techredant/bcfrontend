"use client";

import * as React from "react";
import { ThemeProvider as NextThemesProvider } from "next-themes";
import { NEXT_THEME_IDS } from "@/constants/appearance-themes";

export function ThemeProvider({
  children,
  ...props
}: React.ComponentProps<typeof NextThemesProvider>) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="dark"
      enableSystem
      disableTransitionOnChange
      themes={[...NEXT_THEME_IDS]}
      {...props}
    >
      {children}
    </NextThemesProvider>
  );
}
