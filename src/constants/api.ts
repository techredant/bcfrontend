/** Public API base — must match mobile `EXPO_PUBLIC_API_URL`. */
export const API_PUBLIC_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "https://castapi-production.up.railway.app"
).replace(/\/$/, "");

/** Public media CDN — must match backend `CLOUDFRONT_URL` / Kotlin `CDN_BASE_URL`. */
export const MEDIA_CDN_URL = (
  process.env.NEXT_PUBLIC_CDN_BASE_URL ??
    "https://dtjlba0j1xvqa.cloudfront.net"
).replace(/\/$/, "");

export const STREAM_API_KEY = process.env.NEXT_PUBLIC_STREAM_API_KEY ?? "";

export const ADMIN_API_KEY = process.env.NEXT_PUBLIC_ADMIN_API_KEY ?? "";
