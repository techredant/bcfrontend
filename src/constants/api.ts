/** Public API base — must match mobile `EXPO_PUBLIC_API_URL`. */
export const API_PUBLIC_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "https://cast-api-zeta.vercel.app"
).replace(/\/$/, "");

export const STREAM_API_KEY = process.env.NEXT_PUBLIC_STREAM_API_KEY ?? "";

export const ADMIN_API_KEY = process.env.NEXT_PUBLIC_ADMIN_API_KEY ?? "";
