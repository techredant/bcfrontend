import { create } from "zustand";

export type AppNotification = {
  id: string;
  type: string;
  title: string;
  body?: string;
  read?: boolean;
  createdAt: string;
  data?: Record<string, unknown>;
};

type NotificationState = {
  items: AppNotification[];
  unreadCount: number;
  setItems: (items: AppNotification[]) => void;
  addNotification: (n: AppNotification) => void;
  markRead: (id: string) => void;
};

export const useNotificationStore = create<NotificationState>((set) => ({
  items: [],
  unreadCount: 0,
  setItems: (items) =>
    set({
      items,
      unreadCount: items.filter((n) => !n.read).length,
    }),
  addNotification: (n) =>
    set((s) => {
      const items = [n, ...s.items.filter((i) => i.id !== n.id)].slice(0, 50);
      return {
        items,
        unreadCount: items.filter((i) => !i.read).length,
      };
    }),
  markRead: (id) =>
    set((s) => {
      const items = s.items.map((n) =>
        n.id === id ? { ...n, read: true } : n,
      );
      return { items, unreadCount: items.filter((n) => !n.read).length };
    }),
}));
