"use client";

import { formatDistanceToNow } from "date-fns";
import { useNotificationStore } from "@/stores/notificationStore";
import { Button } from "@/components/ui/button";

export default function NotificationsPage() {
  const { items, markRead } = useNotificationStore();

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-border bg-background/80 backdrop-blur-md">
        <h1 className="px-4 py-3 text-xl font-bold">Notifications</h1>
      </header>
      {items.length === 0 ? (
        <div className="px-4 py-16 text-center text-muted-foreground">
          <p className="font-semibold text-foreground">Nothing here yet</p>
          <p className="mt-1 text-sm">
            Real-time alerts arrive via Socket.IO — same channel as mobile.
          </p>
        </div>
      ) : (
        <ul>
          {items.map((n) => (
            <li
              key={n.id}
              className={`border-b border-border px-4 py-4 transition-colors hover:bg-accent/30 ${
                !n.read ? "bg-primary/5" : ""
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">{n.title}</p>
                  {n.body && (
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      {n.body}
                    </p>
                  )}
                  <time className="mt-1 block text-xs text-muted-foreground">
                    {formatDistanceToNow(new Date(n.createdAt), {
                      addSuffix: true,
                    })}
                  </time>
                </div>
                {!n.read && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => markRead(n.id)}
                  >
                    Mark read
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
