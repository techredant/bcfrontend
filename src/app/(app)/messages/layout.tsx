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

  return (
    <div className="flex h-[calc(100vh)] flex-col">
      <header className="shrink-0 px-4 py-3">
        <h1 className="text-xl font-bold">Chat</h1>
        <p className="text-sm text-muted-foreground">
          Message people you follow and your followers
        </p>
      </header>
      <div className="min-h-0 flex-1">{children}</div>
    </div>
  );
}
