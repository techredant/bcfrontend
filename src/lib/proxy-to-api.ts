import { NextResponse } from "next/server";
import { API_PUBLIC_URL } from "@/constants/api";

function bypassHeaders(): Record<string, string> {
  const bypass = (
    process.env.VERCEL_PROTECTION_BYPASS ||
    process.env.NEXT_PUBLIC_VERCEL_PROTECTION_BYPASS ||
    ""
  ).trim();
  if (!bypass) return {};
  return {
    "x-vercel-protection-bypass": bypass,
    "x-vercel-set-bypass-cookie": "true",
  };
}

/** Server-side fetch to the Broadcast API (no browser CORS). */
export async function proxyToApi(request: Request, apiPath: string) {
  const headers: Record<string, string> = { ...bypassHeaders() };
  const contentType = request.headers.get("content-type");
  if (contentType) headers["Content-Type"] = contentType;
  const auth = request.headers.get("authorization");
  if (auth) headers.Authorization = auth;

  const init: RequestInit = {
    method: request.method,
    headers,
    cache: "no-store",
  };
  if (request.method !== "GET" && request.method !== "HEAD") {
    init.body = await request.text();
  }

  const res = await fetch(`${API_PUBLIC_URL}${apiPath}`, init);
  const text = await res.text();
  return new NextResponse(text, {
    status: res.status,
    headers: {
      "Content-Type": res.headers.get("content-type") || "application/json",
    },
  });
}
