import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatNickHandle(nick?: string | null): string {
  if (!nick) return "";
  return nick.startsWith("@") ? nick : `@${nick}`;
}

export function stripNickPrefix(nick?: string | null): string {
  if (!nick) return "";
  return nick.replace(/^@/, "");
}

export function dedupeById<T extends { _id?: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const id = String(item._id ?? "");
    if (!id || seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}
