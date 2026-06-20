import { getStoredToken } from "@/lib/auth-storage";

/** Auth + optional Vercel deployment protection bypass for browser API calls. */
export function buildApiHeaders(
  token?: string | null,
  extra?: Record<string, string>,
): Record<string, string> {
  const headers: Record<string, string> = { ...extra };
  const resolvedToken =
    token ?? (typeof window !== "undefined" ? getStoredToken() : null);
  if (resolvedToken) {
    headers.Authorization = `Bearer ${resolvedToken}`;
  }
  const bypass = process.env.NEXT_PUBLIC_VERCEL_PROTECTION_BYPASS?.trim();
  if (bypass) {
    headers["x-vercel-protection-bypass"] = bypass;
    headers["x-vercel-set-bypass-cookie"] = "true";
  }
  return headers;
}
