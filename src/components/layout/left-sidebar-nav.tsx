"use client";

import { memo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import {
  Home,
  Bell,
  MessageCircle,
  Clock,
  ShoppingCart,
  Images,
  Users,
  UsersRound,
  Radio,
  Mic2,
  Settings,
  Shield,
  Plus,
  Megaphone,
  Newspaper,
  ListChecks,
  TrendingUp,
  Search,
  Flag,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { panelCard, panelCardHover } from "@/components/layout/panel-card-styles";
import { useNotificationStore } from "@/stores/notificationStore";
import { useUiStore } from "@/stores/uiStore";
import { useUserStore } from "@/stores/userStore";

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  accent?: "live" | "space";
};

type NavGroup = {
  title: string;
  items: NavItem[];
};

const navGroups: NavGroup[] = [
  {
    title: "Community",
    items: [
      { href: "/home", label: "Home", icon: Home },
      { href: "/trends", label: "Trends", icon: TrendingUp },
      { href: "/messages", label: "Chat", icon: MessageCircle },
      { href: "/status", label: "Status", icon: Clock },
      { href: "/news", label: "News", icon: Newspaper },
      { href: "/search", label: "Search", icon: Search },
      { href: "/polls", label: "Polls", icon: ListChecks },
      { href: "/members", label: "Members", icon: Users },
      { href: "/groups", label: "Groups", icon: UsersRound },
      { href: "/market", label: "Market", icon: ShoppingCart },
      { href: "/advertiser", label: "Promote", icon: Megaphone },
      { href: "/media", label: "Media", icon: Images },
    ],
  },
  {
    title: "Broadcast",
    items: [
      { href: "/live", label: "Live streams", icon: Radio, accent: "live" },
      { href: "/spaces", label: "Audio rooms", icon: Mic2, accent: "space" },
    ],
  },
  {
    title: "Account",
    items: [
      { href: "/notifications", label: "Notifications", icon: Bell },
      { href: "/reports", label: "My Reports", icon: Flag },
      { href: "/settings", label: "Settings", icon: Settings },
    ],
  },
];

function NavLink({
  href,
  label,
  icon: Icon,
  active,
  accent,
  badge,
  unreadCount,
}: {
  href: string;
  label: string;
  icon: LucideIcon;
  active: boolean;
  accent?: "live" | "space";
  badge: boolean;
  unreadCount: number;
}) {
  const accentIcon =
    active
      ? "bg-[#1e3a8a]/18 text-[#1e40af] dark:text-[#60a5fa]"
      : accent === "live"
        ? "bg-[#FE2C55]/15 text-[#FE2C55]"
        : accent === "space"
          ? "bg-violet-500/15 text-violet-500"
          : "bg-muted/60 text-muted-foreground group-hover:text-foreground";

  return (
    <Link
      href={href}
      prefetch
      className={cn(
        "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-semibold transition-all",
        active
          ? "bg-linear-to-r from-[#1e3a8a]/20 via-[#2563eb]/10 to-transparent text-foreground dark:from-[#1e3a8a]/30 dark:via-[#3b82f6]/12"
          : "text-muted-foreground hover:bg-muted/40 hover:text-foreground",
      )}
    >
      <span
        className={cn(
          "relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors",
          accentIcon,
        )}
      >
        <Icon className="h-[17px] w-[17px]" strokeWidth={active ? 2.25 : 2} />
        {badge && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#FE2C55] px-0.5 text-[9px] font-bold text-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </span>
      <span className="flex-1 truncate">{label}</span>
      {accent === "live" && !active && (
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#FE2C55] opacity-70" />
      )}
    </Link>
  );
}

function LeftSidebarNavInner() {
  const pathname = usePathname();
  const unreadCount = useNotificationStore((s) => s.unreadCount);
  const setComposeOpen = useUiStore((s) => s.setComposeOpen);
  const isAdmin = useUserStore((s) => s.userDetails?.role === "admin");

  return (
    <>
      <div className={cn("mb-3 px-4 py-3.5", panelCard)}>
        <button
          type="button"
          onClick={() => setComposeOpen(true)}
          className="flex w-full items-center justify-center gap-2.5 rounded-xl bg-[#1F2937] py-2.5 text-sm font-bold text-white shadow-[0_4px_14px_rgba(0,0,0,0.22)] transition-all hover:bg-[#374151] active:scale-[0.98] dark:shadow-[0_4px_14px_rgba(0,0,0,0.45)]"
        >
          <Plus className="h-5 w-5" strokeWidth={2.5} />
          Post to feed
        </button>
      </div>

      <nav className="flex flex-col gap-3 pb-2">
        {navGroups.map((group) => (
          <div key={group.title} className="overflow-hidden">
            <p className="mb-1.5 px-1 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground/80">
              {group.title}
            </p>
            <div className={cn("space-y-0.5 p-2.5", panelCard)}>
              {group.items.map(({ href, label, icon, accent }) => (
                <NavLink
                  key={href}
                  href={href}
                  label={label}
                  icon={icon}
                  accent={accent}
                  active={
                    pathname === href || pathname.startsWith(`${href}/`)
                  }
                  badge={href === "/notifications" && unreadCount > 0}
                  unreadCount={unreadCount}
                />
              ))}
            </div>
          </div>
        ))}

        {isAdmin && (
          <div className="overflow-hidden">
            <p className="mb-1.5 px-1 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground/80">
              Studio
            </p>
            <div className={cn("space-y-0.5 p-2.5", panelCard, panelCardHover)}>
              <NavLink
                href="/admin"
                label="Admin"
                icon={Shield}
                active={pathname.startsWith("/admin")}
                badge={false}
                unreadCount={0}
              />
            </div>
          </div>
        )}
      </nav>
    </>
  );
}

export const LeftSidebarNav = memo(LeftSidebarNavInner);
