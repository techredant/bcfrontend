"use client";

import Image from "next/image";
import {
  AtSign,
  Bell,
  Heart,
  MessageCircle,
  Phone,
  Radio,
  ShoppingCart,
  UserPlus,
  CheckCircle2,
  Shield,
  Trash2,
  Check,
} from "lucide-react";
import type { AppNotification } from "@/types/notifications";
import {
  formatNotificationTime,
  notificationIcon,
} from "@/types/notifications";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function IconForType({ type }: { type?: string }) {
  const name = notificationIcon(type);
  const className = "h-5 w-5 text-primary";
  switch (name) {
    case "person-add":
      return <UserPlus className={className} />;
    case "heart":
      return <Heart className={className} />;
    case "chatbubble":
      return <MessageCircle className={className} />;
    case "at":
      return <AtSign className={className} />;
    case "mail":
      return <MessageCircle className={className} />;
    case "radio":
      return <Radio className={className} />;
    case "cart":
      return <ShoppingCart className={className} />;
    case "call":
      return <Phone className={className} />;
    case "checkmark-circle":
      return <CheckCircle2 className={className} />;
    case "shield":
      return <Shield className={className} />;
    default:
      return <Bell className={className} />;
  }
}

type Props = {
  item: AppNotification;
  onPress: (item: AppNotification) => void;
  onMarkRead: (id: string) => void;
  onDelete: (id: string) => void;
};

export function NotificationItem({
  item,
  onPress,
  onMarkRead,
  onDelete,
}: Props) {
  const id = item._id;
  const unread = !item.read;

  return (
    <div
      className={cn(
        "group flex gap-3 border-b border-border px-4 py-4 transition-colors hover:bg-accent/30",
        unread && "bg-primary/5",
      )}
    >
      <button
        type="button"
        className="flex min-w-0 flex-1 items-start gap-3 text-left"
        onClick={() => onPress(item)}
      >
        <div className="relative shrink-0">
          {item.actor?.image ? (
            <Image
              src={item.actor.image}
              alt=""
              width={44}
              height={44}
              className="h-11 w-11 rounded-full object-cover"
              unoptimized
            />
          ) : (
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-muted">
              <IconForType type={item.type} />
            </div>
          )}
          {unread ? (
            <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-primary ring-2 ring-background" />
          ) : null}
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-semibold leading-snug">{item.title}</p>
          {item.body ? (
            <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">
              {item.body}
            </p>
          ) : null}
          <time className="mt-1 block text-xs text-muted-foreground">
            {formatNotificationTime(item.createdAt)}
          </time>
        </div>
      </button>
      <div className="flex shrink-0 flex-col gap-1 opacity-0 transition-opacity group-hover:opacity-100">
        {unread && id ? (
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            aria-label="Mark read"
            onClick={() => onMarkRead(id)}
          >
            <Check className="h-4 w-4" />
          </Button>
        ) : null}
        {id ? (
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-destructive"
            aria-label="Delete"
            onClick={() => onDelete(id)}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        ) : null}
      </div>
    </div>
  );
}
