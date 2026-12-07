import type { AppRouterInstance } from "next/dist/shared/lib/app-router-context.shared-runtime";
import type { NotificationData } from "@/types/notifications";
import { dispatchIncomingCall } from "@/lib/incoming-call-dispatch";

export function streamChannelPath(channelId: string) {
  const id = channelId.includes(":") ? channelId.split(":").pop()! : channelId;
  return `/messages/${encodeURIComponent(id)}`;
}

type IncomingCallMeta = {
  callerName?: string;
  callerImage?: string;
};

function isMissedCallNotification(data: NotificationData): boolean {
  return data.type === "missed_call" || data.screen === "missed_call";
}

function showIncomingCallFromNotification(
  data: NotificationData,
  meta?: IncomingCallMeta,
) {
  if (isMissedCallNotification(data)) return false;

  if (data.screen === "call_request" || data.type === "call_request") {
    dispatchIncomingCall({
      callId: String(data.callId || data.channelName || data.requestId || ""),
      callerName: meta?.callerName || "Incoming call",
      callerImage: meta?.callerImage,
      callMode: data.callMode === "audio" ? "audio" : "video",
      requestId: data.requestId || data.entityId,
      isRequest: true,
    });
    return true;
  }

  if (!data.callId) return false;

  const isIncoming =
    data.screen === "call" ||
    data.type === "incoming_call" ||
    data.isCaller === "false";

  if (!isIncoming) return false;

  dispatchIncomingCall({
    callId: String(data.callId),
    callerName: meta?.callerName || "Incoming call",
    callerImage: meta?.callerImage,
    callMode: data.callMode === "audio" ? "audio" : "video",
  });
  return true;
}

export function handleNotificationDataRedirect(
  router: AppRouterInstance,
  data: NotificationData,
  meta?: IncomingCallMeta,
) {
  if (isMissedCallNotification(data)) {
    const channel = data.channelId || data.callId || data.entityId;
    if (channel) {
      router.push(streamChannelPath(String(channel)));
    } else {
      router.push("/notifications");
    }
    return;
  }

  if (data.screen === "live" && data.callId) {
    router.push(`/live/${encodeURIComponent(String(data.callId))}`);
    return;
  }

  if (typeof data.url === "string" && data.url.startsWith("/")) {
    router.push(data.url.split("?")[0] || data.url);
    return;
  }

  if (showIncomingCallFromNotification(data, meta)) {
    return;
  }

  if (data.screen === "chat" && data.channelId) {
    router.push(streamChannelPath(String(data.channelId)));
    return;
  }

  if (data.screen === "verification") {
    router.push("/settings");
    return;
  }

  if (data.screen === "profile" && data.authorId) {
    router.push(`/profile/${data.authorId}`);
    return;
  }

  if (data.screen === "follow" && data.authorId) {
    router.push(`/profile/${data.authorId}`);
    return;
  }

  if (data.screen === "group" && data.groupId) {
    router.push(`/groups/${encodeURIComponent(String(data.groupId))}`);
    return;
  }

  if (data.screen === "post" || data.screen === "mention" || data.screen === "activity") {
    router.push("/home");
    return;
  }

  if (data.screen === "marketplace") {
    router.push(data.entityId ? `/market/${data.entityId}` : "/market");
    return;
  }

  if (data.screen === "notifications") {
    router.push("/notifications");
    return;
  }

  router.push("/notifications");
}

export function mapSocketPayloadToNotification(payload: {
  _id?: string;
  id?: string;
  type?: string;
  title?: string;
  body?: string;
  read?: boolean;
  createdAt?: string;
  data?: NotificationData;
}): import("@/types/notifications").AppNotification {
  return {
    _id: payload._id || payload.id,
    type: payload.type,
    title: payload.title,
    body: payload.body,
    read: payload.read,
    createdAt: payload.createdAt,
    data: payload.data,
    actor: (payload as { actor?: import("@/types/notifications").NotificationActor }).actor,
    category: (payload as { category?: string }).category as import("@/types/notifications").NotificationCategory,
  };
}
