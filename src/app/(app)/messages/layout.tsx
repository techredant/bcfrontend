"use client";

import { usePathname } from "next/navigation";

export default function MessagesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isFullWidth =
    pathname?.startsWith("/messages/call/") ||
    pathname?.startsWith("/messages/group/") ||
    pathname === "/messages/create-group";

  if (isFullWidth) {
    return <>{children}</>;
  }

  return <div className="flex h-[calc(100vh)] min-h-0 flex-col">{children}</div>;
}
