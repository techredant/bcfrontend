import { proxyToApi } from "@/lib/proxy-to-api";

export async function GET(request: Request) {
  try {
    return await proxyToApi(request, "/api/auth/me");
  } catch {
    return Response.json(
      { message: "Can't reach the Broadcast API." },
      { status: 503 },
    );
  }
}
