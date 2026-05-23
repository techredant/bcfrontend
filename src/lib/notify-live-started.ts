import { API_PUBLIC_URL } from "@/constants/api";

export async function notifyLiveStarted(params: {
  hostClerkId: string;
  callId: string;
  title?: string;
  level?: string;
}): Promise<void> {
  try {
    await fetch(`${API_PUBLIC_URL}/api/live/notify-started`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
    });
  } catch (err) {
    console.warn("notifyLiveStarted failed:", err);
  }
}
