import { apiDelete, apiGet, apiPatch } from "@/lib/api";
import type {
  AppNotification,
  NotificationPreferences,
  NotificationSection,
} from "@/types/notifications";
import { sectionToCategory } from "@/types/notifications";

export async function fetchNotifications(
  token: string,
  params: {
    userId: string;
    section?: NotificationSection;
    cursor?: string | null;
    limit?: number;
  },
) {
  const category = sectionToCategory(params.section || "all");
  return apiGet<{
    notifications: AppNotification[];
    unreadCount: number;
    nextCursor: string | null;
  }>("/api/notifications", token, {
    params: {
      userId: params.userId,
      category: category || "all",
      cursor: params.cursor || undefined,
      limit: params.limit || 30,
    },
  });
}

export async function fetchUnreadCount(token: string, userId: string) {
  const data = await apiGet<{ unreadCount: number }>(
    "/api/notifications/unread-count",
    token,
    { params: { userId } },
  );
  return data.unreadCount;
}

export async function markNotificationRead(
  token: string,
  userId: string,
  id: string,
) {
  return apiPatch<{ unreadCount: number }>(
    `/api/notifications/${id}/read`,
    { userId },
    token,
  );
}

export async function markAllNotificationsRead(
  token: string,
  userId: string,
  section: NotificationSection = "all",
) {
  const category = sectionToCategory(section);
  return apiPatch<{ unreadCount: number }>(
    "/api/notifications/read-all",
    { userId, category: category || "all" },
    token,
  );
}

export async function deleteNotificationApi(
  token: string,
  userId: string,
  id: string,
) {
  return apiDelete<{ unreadCount: number }>(
    `/api/notifications/${id}?userId=${encodeURIComponent(userId)}`,
    token,
  );
}

export async function fetchNotificationPreferences(
  token: string,
  userId: string,
) {
  const data = await apiGet<{ preferences: NotificationPreferences }>(
    "/api/notifications/preferences",
    token,
    { params: { userId } },
  );
  return data.preferences;
}

export async function updateNotificationPreferences(
  token: string,
  userId: string,
  updates: Partial<NotificationPreferences>,
) {
  const data = await apiPatch<{ preferences: NotificationPreferences }>(
    "/api/notifications/preferences",
    { userId, ...updates },
    token,
  );
  return data.preferences;
}
