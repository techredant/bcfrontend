"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import {
  Home,
  Bell,
  MessageCircle,
  Clock,
  ShoppingCart,
  Images,
  Users,
  Radio,
  Mic2,
  Settings,
  Shield,
  Plus,
  ChevronRight,
} from "lucide-react";
import { useUser } from "@clerk/nextjs";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useUserStore } from "@/stores/userStore";
import { useNotificationStore } from "@/stores/notificationStore";
import { useUiStore } from "@/stores/uiStore";
import { VerifiedBadge } from "@/components/shared/VerifiedBadge";

const navItems = [
  { href: "/home", label: "Home", icon: Home },
  { href: "/messages", label: "Chat", icon: MessageCircle },
  { href: "/status", label: "Status", icon: Clock },
  { href: "/market", label: "Market", icon: ShoppingCart },
  { href: "/members", label: "Members", icon: Users },
  { href: "/media", label: "Media", icon: Images },
  { href: "/notifications", label: "Notifications", icon: Bell },
  { href: "/live", label: "Live Streams", icon: Radio },
  { href: "/spaces", label: "Audio Rooms", icon: Mic2 },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function LeftSidebar() {
  const pathname = usePathname();
  const { resolvedTheme } = useTheme();
  const { user } = useUser();
  const userDetails = useUserStore((s) => s.userDetails);
  const unreadCount = useNotificationStore((s) => s.unreadCount);
  const setComposeOpen = useUiStore((s) => s.setComposeOpen);
  const isAdmin = userDetails?.role === "admin";
  const isDark = resolvedTheme === "dark";

  const displayName =
    `${userDetails?.firstName ?? ""} ${userDetails?.lastName ?? ""} ${userDetails?.companyName ?? ""}`.trim() ||
    userDetails?.nickName ||
    "Account";

  const handle = userDetails?.nickName?.replace(/^@/, "") ?? "member";

  return (
    <aside
      className={cn(
        "sticky top-0 flex h-screen w-[260px] shrink-0 flex-col border-r border-border",
        isDark ? "bg-[#0a0a0a]" : "bg-card",
      )}
    >
      {/* Profile header — matches mobile drawer */}
      <Link
        href="/profile"
        className="flex items-center gap-3 border-b border-border px-4 pb-4 pt-12 transition-opacity hover:opacity-90"
      >
        <Avatar className="h-10 w-10 shrink-0">
          <AvatarImage src={userDetails?.image ?? user?.imageUrl} />
          <AvatarFallback>
            {displayName.slice(0, 1).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold leading-tight">
            {displayName}
          </p>
          <p className="truncate text-xs text-muted-foreground">@{handle}</p>
        </div>
        {userDetails?.isVerified && <VerifiedBadge size={16} />}
        <ChevronRight className="h-[18px] w-[18px] shrink-0 text-muted-foreground" />
      </Link>

      <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto py-2">
        {navItems.map(({ href, label, icon: Icon }) => {
          const active =
            pathname === href || pathname.startsWith(`${href}/`);
          const badge = href === "/notifications" && unreadCount > 0;

          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex items-center gap-4 px-4 py-3 text-sm font-bold transition-colors",
                active
                  ? "text-primary"
                  : "text-foreground hover:bg-accent/50",
              )}
            >
              <span className="relative shrink-0">
                <Icon
                  className={cn(
                    "h-6 w-6",
                    active ? "text-primary" : "text-foreground",
                  )}
                  strokeWidth={active ? 2.5 : 2}
                />
                {badge && (
                  <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-white">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </span>
              <span className="flex-1">{label}</span>
            </Link>
          );
        })}

        {isAdmin && (
          <Link
            href="/admin"
            className={cn(
              "flex items-center gap-4 px-4 py-3 text-sm font-bold transition-colors",
              pathname.startsWith("/admin")
                ? "text-primary"
                : "text-foreground hover:bg-accent/50",
            )}
          >
            <Shield
              className={cn(
                "h-6 w-6",
                pathname.startsWith("/admin")
                  ? "text-primary"
                  : "text-foreground",
              )}
            />
            <span>Admin</span>
          </Link>
        )}
      </nav>

      {/* Post — plus icon like mobile FAB */}
      <div className="border-t border-border px-4 py-4">
        <button
          type="button"
          onClick={() => setComposeOpen(true)}
          className="flex w-full items-center justify-center gap-2.5 rounded-full bg-[#1F2937] py-3.5 text-[15px] font-bold text-white shadow-md transition-transform hover:scale-[1.02] active:scale-[0.98]"
        >
          <Plus className="h-7 w-7 stroke-[2.5]" />
          Post
        </button>
      </div>
    </aside>
  );
}
