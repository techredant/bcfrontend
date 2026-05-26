import { API_PUBLIC_URL } from "@/constants/api";

export function postNotifyChatMessage(body: {
  messageId: string;
  channelId: string;
  channelType?: string;
  senderId: string;
  text: string;
  senderName?: string;
}) {
  const postNotify = () =>
    fetch(`${API_PUBLIC_URL}/api/stream/notify-chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        channelType: "messaging",
        ...body,
      }),
    });

  void postNotify().catch(() => {
    setTimeout(() => void postNotify().catch(() => {}), 2000);
  });
}
