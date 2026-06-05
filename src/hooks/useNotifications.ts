"use client";

import { useAuth } from "@/providers/auth-provider";
import { useCallback, useEffect } from "react";
import {
  deleteNotificationApi,
  fetchNotificationPreferences,
  fetchNotifications,
  fetchUnreadCount,
  markAllNotificationsRead,
  markNotificationRead,
  updateNotificationPreferences,
} from "@/lib/notifications-api";
import { useNotificationStore } from "@/stores/notificationStore";
import type {
  NotificationPreferences,
  NotificationSection,
} from "@/types/notifications";

export function useNotificationsBootstrap() {
  const { userId, getToken, isLoaded } = useAuth();
  const setUnreadCount = useNotificationStore((s) => s.setUnreadCount);

  useEffect(() => {
    if (!isLoaded || !userId) return;
    void (async () => {
      try {
        const token = await getToken();
        if (!token) return;
        const count = await fetchUnreadCount(token, userId);
        setUnreadCount(count);
      } catch {
        /* ignore */
      }
    })();
  }, [isLoaded, userId, getToken, setUnreadCount]);
}

export function useNotificationsPage() {
  const { userId, getToken } = useAuth();
  const notifications = useNotificationStore((s) => s.notifications);
  const unreadCount = useNotificationStore((s) => s.unreadCount);
  const loading = useNotificationStore((s) => s.loading);
  const refreshing = useNotificationStore((s) => s.refreshing);
  const hasMore = useNotificationStore((s) => s.hasMore);
  const cursor = useNotificationStore((s) => s.cursor);
  const activeSection = useNotificationStore((s) => s.activeSection);
  const preferences = useNotificationStore((s) => s.preferences);
  const setActiveSection = useNotificationStore((s) => s.setActiveSection);
  const setPreferences = useNotificationStore((s) => s.setPreferences);
  const setLoading = useNotificationStore((s) => s.setLoading);
  const setRefreshing = useNotificationStore((s) => s.setRefreshing);
  const setPage = useNotificationStore((s) => s.setPage);
  const appendPage = useNotificationStore((s) => s.appendPage);
  const setUnreadCount = useNotificationStore((s) => s.setUnreadCount);
  const markReadLocal = useNotificationStore((s) => s.markReadLocal);
  const markAllReadLocal = useNotificationStore((s) => s.markAllReadLocal);
  const removeLocal = useNotificationStore((s) => s.removeLocal);
  const reset = useNotificationStore((s) => s.reset);

  const load = useCallback(
    async (replace = false) => {
      if (!userId) return;
      const token = await getToken();
      if (!token) return;

      const section = useNotificationStore.getState().activeSection;
      const pageCursor = replace
        ? null
        : useNotificationStore.getState().cursor;

      if (replace) {
        setRefreshing(true);
        reset();
      } else {
        setLoading(true);
      }

      try {
        const result = await fetchNotifications(token, {
          userId,
          section,
          cursor: pageCursor,
        });
        if (replace) {
          setPage(
            result.notifications,
            result.nextCursor,
            Boolean(result.nextCursor),
          );
          setUnreadCount(result.unreadCount);
        } else {
          appendPage(
            result.notifications,
            result.nextCursor,
            Boolean(result.nextCursor),
          );
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [
      userId,
      getToken,
      reset,
      setRefreshing,
      setLoading,
      setPage,
      appendPage,
      setUnreadCount,
    ],
  );

  useEffect(() => {
    if (!userId) return;
    void load(true);
  }, [userId, activeSection, load]);

  useEffect(() => {
    if (!userId) return;
    void (async () => {
      const token = await getToken();
      if (!token) return;
      try {
        const prefs = await fetchNotificationPreferences(token, userId);
        setPreferences(prefs);
      } catch {
        /* ignore */
      }
    })();
  }, [userId, getToken, setPreferences]);

  const markRead = useCallback(
    async (id: string) => {
      if (!userId) return;
      markReadLocal(id);
      const token = await getToken();
      if (!token) return;
      const result = await markNotificationRead(token, userId, id);
      setUnreadCount(result.unreadCount);
    },
    [userId, getToken, markReadLocal, setUnreadCount],
  );

  const markAllRead = useCallback(
    async (section?: NotificationSection) => {
      if (!userId) return;
      const sec = section ?? useNotificationStore.getState().activeSection;
      markAllReadLocal();
      const token = await getToken();
      if (!token) return;
      const result = await markAllNotificationsRead(token, userId, sec);
      setUnreadCount(result.unreadCount);
    },
    [userId, getToken, markAllReadLocal, setUnreadCount],
  );

  const removeNotification = useCallback(
    async (id: string) => {
      if (!userId) return;
      removeLocal(id);
      const token = await getToken();
      if (!token) return;
      const result = await deleteNotificationApi(token, userId, id);
      setUnreadCount(result.unreadCount);
    },
    [userId, getToken, removeLocal, setUnreadCount],
  );

  const updatePreferences = useCallback(
    async (updates: Partial<NotificationPreferences>) => {
      if (!userId) return;
      const token = await getToken();
      if (!token) return;
      const prefs = await updateNotificationPreferences(token, userId, updates);
      setPreferences(prefs);
    },
    [userId, getToken, setPreferences],
  );

  return {
    notifications,
    unreadCount,
    loading,
    refreshing,
    hasMore,
    cursor,
    activeSection,
    preferences,
    setActiveSection,
    refresh: () => load(true),
    loadMore: () => load(false),
    markRead,
    markAllRead,
    removeNotification,
    updatePreferences,
  };
}
