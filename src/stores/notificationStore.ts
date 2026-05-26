import { create } from "zustand";
import type {
  AppNotification,
  NotificationPreferences,
  NotificationSection,
} from "@/types/notifications";

type NotificationState = {
  notifications: AppNotification[];
  unreadCount: number;
  loading: boolean;
  refreshing: boolean;
  hasMore: boolean;
  cursor: string | null;
  activeSection: NotificationSection;
  preferences: NotificationPreferences | null;
  setActiveSection: (section: NotificationSection) => void;
  setPreferences: (preferences: NotificationPreferences | null) => void;
  setLoading: (loading: boolean) => void;
  setRefreshing: (refreshing: boolean) => void;
  setPage: (notifications: AppNotification[], cursor: string | null, hasMore: boolean) => void;
  appendPage: (notifications: AppNotification[], cursor: string | null, hasMore: boolean) => void;
  setUnreadCount: (count: number) => void;
  mergeNotification: (incoming: AppNotification) => void;
  markReadLocal: (id: string) => void;
  markAllReadLocal: () => void;
  removeLocal: (id: string) => void;
  reset: () => void;
};

function countUnread(list: AppNotification[]) {
  return list.filter((n) => !n.read).length;
}

export const useNotificationStore = create<NotificationState>((set) => ({
  notifications: [],
  unreadCount: 0,
  loading: false,
  refreshing: false,
  hasMore: true,
  cursor: null,
  activeSection: "all",
  preferences: null,

  setActiveSection: (activeSection) => set({ activeSection, cursor: null, hasMore: true }),
  setPreferences: (preferences) => set({ preferences }),
  setLoading: (loading) => set({ loading }),
  setRefreshing: (refreshing) => set({ refreshing }),
  setUnreadCount: (unreadCount) => set({ unreadCount }),

  setPage: (notifications, cursor, hasMore) =>
    set({
      notifications,
      cursor,
      hasMore,
      unreadCount: countUnread(notifications),
    }),

  appendPage: (notifications, cursor, hasMore) =>
    set((s) => {
      const merged = [...s.notifications, ...notifications];
      return {
        notifications: merged,
        cursor,
        hasMore,
        unreadCount: countUnread(merged),
      };
    }),

  mergeNotification: (incoming) =>
    set((s) => {
      const id = incoming._id;
      let list = s.notifications;
      if (id) {
        const idx = list.findIndex((n) => n._id === id);
        if (idx >= 0) {
          const next = [...list];
          next[idx] = { ...next[idx], ...incoming };
          list = next;
        } else {
          list = [incoming, ...list].slice(0, 200);
        }
      } else {
        list = [incoming, ...list].slice(0, 200);
      }
      return { notifications: list, unreadCount: countUnread(list) };
    }),

  markReadLocal: (id) =>
    set((s) => {
      const notifications = s.notifications.map((n) =>
        n._id === id ? { ...n, read: true } : n,
      );
      return { notifications, unreadCount: countUnread(notifications) };
    }),

  markAllReadLocal: () =>
    set((s) => ({
      notifications: s.notifications.map((n) => ({ ...n, read: true })),
      unreadCount: 0,
    })),

  removeLocal: (id) =>
    set((s) => {
      const notifications = s.notifications.filter((n) => n._id !== id);
      return { notifications, unreadCount: countUnread(notifications) };
    }),

  reset: () =>
    set({
      notifications: [],
      unreadCount: 0,
      loading: false,
      refreshing: false,
      hasMore: true,
      cursor: null,
    }),
}));
