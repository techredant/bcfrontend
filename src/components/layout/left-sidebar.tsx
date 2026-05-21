"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  Hash,
  Bell,
  Mail,
  Radio,
  Mic2,
  Search,
  User,
  Settings,
  PenSquare,
  Shield,
  Sparkles,
} from "lucide-react";
import { useUser } from "@clerk/nextjs";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useUserStore } from "@/stores/userStore";
import { useNotificationStore } from "@/stores/notificationStore";
import { useUiStore } from "@/stores/uiStore";
import { VerifiedBadge } from "@/components/shared/VerifiedBadge";
import { ThemeToggle } from "@/components/layout/theme-toggle";

const navItems = [
  { href: "/home", label: "Home", icon: Home },
  { href: "/explore", label: "Explore", icon: Hash },
  { href: "/notifications", label: "Notifications", icon: Bell },
  { href: "/messages", label: "Messages", icon: Mail },
  { href: "/live", label: "Live", icon: Radio },
  { href: "/spaces", label: "Spaces", icon: Mic2 },
  { href: "/search", label: "Search", icon: Search },
  { href: "/profile", label: "Profile", icon: User },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function LeftSidebar() {
  const pathname = usePathname();
  const { user } = useUser();
  const userDetails = useUserStore((s) => s.userDetails);
  const unreadCount = useNotificationStore((s) => s.unreadCount);
  const setComposeOpen = useUiStore((s) => s.setComposeOpen);
  const isAdmin = userDetails?.role === "admin";

  const displayName =
    `${userDetails?.firstName ?? ""} ${userDetails?.lastName ?? ""}`.trim() ||
    userDetails?.nickName ||
    "Account";

  return (
    <aside className="sticky top-0 flex h-screen w-[275px] shrink-0 flex-col border-r border-border px-3 py-2">
      <div className="mb-4 flex items-center justify-between px-3 py-3">
        <Link
          href="/home"
          className="flex items-center gap-2 transition-opacity hover:opacity-80"
        >
          <Sparkles className="h-8 w-8 text-primary" />
          <span className="text-xl font-bold tracking-tight">Broadcast</span>
        </Link>
        <ThemeToggle />
      </div>

      <nav className="flex flex-1 flex-col gap-0.5">
        {navItems.map(({ href, label, icon: Icon }) => {
          const active =
            pathname === href || pathname.startsWith(`${href}/`);
          const badge = href === "/notifications" && unreadCount > 0;

          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "group flex items-center gap-4 rounded-full px-4 py-3 text-[15px] font-medium transition-all duration-200",
                active
                  ? "font-bold"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground",
              )}
            >
              <span className="relative">
                <Icon
                  className={cn("h-[26px] w-[26px]", active && "stroke-[2.5]")}
                />
                {badge && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </span>
              <span>{label}</span>
            </Link>
          );
        })}

        {isAdmin && (
          <Link
            href="/admin"
            className={cn(
              "group flex items-center gap-4 rounded-full px-4 py-3 text-[15px] font-medium transition-all",
              pathname.startsWith("/admin")
                ? "font-bold"
                : "text-muted-foreground hover:bg-accent",
            )}
          >
            <Shield className="h-[26px] w-[26px]" />
            <span>Admin</span>
          </Link>
        )}
      </nav>

      <Button
        className="mb-4 mt-2 w-full max-w-[220px] self-center text-base"
        size="lg"
        onClick={() => setComposeOpen(true)}
      >
        <PenSquare className="h-5 w-5" />
        Post
      </Button>

      <Link
        href="/profile"
        className="mt-auto flex items-center gap-3 rounded-full p-3 transition-colors hover:bg-accent"
      >
        <Avatar className="h-10 w-10">
          <AvatarImage src={userDetails?.image ?? user?.imageUrl} />
          <AvatarFallback>
            {displayName.slice(0, 1).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold">{displayName}</p>
          <p className="truncate text-sm text-muted-foreground">
            @{userDetails?.nickName?.replace(/^@/, "") ?? "member"}
          </p>
        </div>
        {userDetails?.isVerified && <VerifiedBadge size={18} />}
      </Link>
    </aside>
  );
}
