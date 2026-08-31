"use client";

import { useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { NotificationItem } from "@/components/notifications/notification-item";
import { NotificationListSkeleton } from "@/components/notifications/notification-list-skeleton";
import { Button } from "@/components/ui/button";
import { useNotificationsPage } from "@/hooks/useNotifications";
import { useActiveLiveHosts } from "@/providers/active-live-hosts-provider";
import { filterActiveLivestreamNotifications } from "@/lib/livestream-notifications";
import {
  NOTIFICATION_SECTIONS,
  type AppNotification,
  type NotificationData,
  type NotificationSection,
} from "@/types/notifications";
import { handleNotificationDataRedirect } from "@/lib/notification-routing";
import { cn } from "@/lib/utils";

export default function NotificationsPage() {
  const router = useRouter();
  const {
    notifications,
    unreadCount,
    loading,
    refreshing,
    activeSection,
    setActiveSection,
    hasMore,
    loadMore,
    markRead,
    markAllRead,
    removeNotification,
  } = useNotificationsPage();
  const { activeLiveCallIds } = useActiveLiveHosts();

  const visibleNotifications = useMemo(
    () => filterActiveLivestreamNotifications(notifications, activeLiveCallIds),
    [notifications, activeLiveCallIds],
  );

  const openNotification = useCallback(
    async (item: AppNotification) => {
      if (item._id && !item.read) {
        await markRead(item._id);
      }

      const data: NotificationData = {
        ...(item.data ?? {
          screen: item.type,
          postId: item.entityId,
          callId: item.callId,
          authorId: item.actor?.userId || item.authorId,
          entityId: item.entityId,
        }),
        type: item.type ?? item.data?.type,
        callId: item.data?.callId ?? item.callId,
        channelId:
          item.data?.channelId ??
          (item.type === "missed_call" ? item.entityId : undefined),
      };

      handleNotificationDataRedirect(router, data, {
        callerName: item.actor?.name || item.title,
        callerImage: item.actor?.image,
      });
    },
    [markRead, router],
  );

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-border bg-background/80 backdrop-blur-md">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 py-3">
          <div />
          <h1 className="text-center text-xl font-bold">Activity</h1>
          <div className="flex justify-end">
            {unreadCount > 0 ? (
              <Button
                variant="ghost"
                size="sm"
                className="text-xs"
                onClick={() => void markAllRead()}
              >
                Mark all read
              </Button>
            ) : null}
          </div>
        </div>
        <div className="overflow-x-auto px-4 pb-3">
          <div className="flex w-max max-w-full gap-2">
            {NOTIFICATION_SECTIONS.map((tab) => {
              const selected = tab.key === activeSection;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() =>
                    setActiveSection(tab.key as NotificationSection)
                  }
                  className={cn(
                    "shrink-0 rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors",
                    selected
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border bg-card text-foreground hover:bg-accent",
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {(loading || refreshing) && visibleNotifications.length === 0 ? (
        <NotificationListSkeleton />
      ) : visibleNotifications.length === 0 ? (
        <div className="px-4 py-16 text-center text-muted-foreground">
          <p className="font-semibold text-foreground">No notifications yet</p>
          <p className="mt-1 text-sm">
            Likes, follows, messages, and live updates will show up here.
          </p>
        </div>
      ) : (
        <ul>
          {visibleNotifications.map((n) => (
            <li key={n._id || `${n.type}-${n.createdAt}`}>
              <NotificationItem
                item={n}
                onPress={(item) => void openNotification(item)}
                onMarkRead={(id) => void markRead(id)}
                onDelete={(id) => void removeNotification(id)}
              />
            </li>
          ))}
        </ul>
      )}

      {hasMore && visibleNotifications.length > 0 ? (
        <div className="flex justify-center py-6">
          <Button
            variant="outline"
            disabled={loading}
            onClick={() => void loadMore()}
          >
            {loading ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : null}
            Load more
          </Button>
        </div>
      ) : null}

      {refreshing && visibleNotifications.length > 0 ? (
        <p className="py-2 text-center text-xs text-muted-foreground">
          Refreshing…
        </p>
      ) : null}
    </>
  );
}
