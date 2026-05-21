"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  ShieldCheck,
  Radio,
  Flag,
  BarChart3,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useUserStore } from "@/stores/userStore";

const adminNav = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/users", label: "Users", icon: Users },
  { href: "/admin/verification", label: "Verification", icon: ShieldCheck },
  { href: "/admin/livestreams", label: "Livestreams", icon: Radio },
  { href: "/admin/moderation", label: "Moderation", icon: Flag },
  { href: "/admin/analytics", label: "Analytics", icon: BarChart3 },
];

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const role = useUserStore((s) => s.userDetails?.role);

  if (role !== "admin") {
    return (
      <div className="p-8 text-center">
        <p className="text-lg font-semibold">Admin access required</p>
        <p className="mt-2 text-sm text-muted-foreground">
          Your account does not have admin privileges.
        </p>
        <Link href="/home" className="mt-4 inline-block text-primary">
          Back to home
        </Link>
      </div>
    );
  }

  return (
    <div className="flex min-h-[calc(100vh-0px)]">
      <nav className="w-56 shrink-0 border-r border-border p-3">
        <p className="mb-4 px-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
          Admin
        </p>
        {adminNav.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className={cn(
              "mb-0.5 flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              pathname === href
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-accent",
            )}
          >
            <Icon className="h-4 w-4" />
            {label}
          </Link>
        ))}
      </nav>
      <div className="min-w-0 flex-1 overflow-auto">{children}</div>
    </div>
  );
}
