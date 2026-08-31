import { proxyToApi } from "@/lib/proxy-to-api";

export async function POST(request: Request) {
  try {
    return await proxyToApi(request, "/api/auth/google");
  } catch {
    return Response.json(
      {
        message:
          "Can't reach the Broadcast API. Check NEXT_PUBLIC_API_URL on the web app.",
      },
      { status: 503 },
    );
  }
}
