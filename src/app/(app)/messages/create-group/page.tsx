"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useAuth } from "@clerk/nextjs";
import { useChatContext } from "stream-chat-react";
import { Camera, Check, Loader2, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCreateGroupChat } from "@/hooks/useCreateGroupChat";
import { useChatContacts } from "@/hooks/useChatContacts";
import { accountDisplayName } from "@/lib/account-display";
import type { AppUser } from "@/types/user";
import type { StreamChatTarget } from "@/lib/stream";
import { cn, formatNickHandle } from "@/lib/utils";

function toTarget(user: AppUser): StreamChatTarget {
  return {
    clerkId: user.clerkId,
    firstName: user.firstName,
    lastName: user.lastName,
    companyName: user.companyName,
    nickName: user.nickName,
    image: user.image,
  };
}

function avatarFor(user: AppUser) {
  if (user.image) return user.image;
  const name = user.firstName || user.companyName || "U";
  return `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=1B3A6B&color=fff`;
}

export default function CreateGroupPage() {
  const { userId } = useAuth();
  const { client } = useChatContext();
  const { following, followers } = useChatContacts();
  const [groupName, setGroupName] = useState("");
  const [groupImageUri, setGroupImageUri] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Record<string, StreamChatTarget>>({});
  const [creating, setCreating] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const { handleCreateGroup } = useCreateGroupChat({
    client: client!,
    userId: userId ?? "",
    setCreating,
  });

  const connections = useMemo(() => {
    const map = new Map<string, AppUser>();
    for (const u of [...followers, ...following]) {
      if (u.clerkId && u.clerkId !== userId) map.set(u.clerkId, u);
    }
    return [...map.values()];
  }, [followers, following, userId]);

  const filtered = useMemo(() => {
    if (!search.trim()) return connections;
    const q = search.toLowerCase();
    return connections.filter((u) => {
      const name = accountDisplayName(u).toLowerCase();
      const nick = (u.nickName ?? "").toLowerCase();
      return name.includes(q) || nick.includes(q);
    });
  }, [connections, search]);

  const selectedList = useMemo(() => Object.values(selected), [selected]);

  const toggleMember = useCallback((user: AppUser) => {
    setSelected((prev) => {
      const next = { ...prev };
      if (next[user.clerkId]) delete next[user.clerkId];
      else next[user.clerkId] = toTarget(user);
      return next;
    });
  }, []);

  const pickGroupImage = useCallback((file: File | undefined) => {
    if (!file) return;
    setGroupImageUri((prev) => {
      if (prev?.startsWith("blob:")) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });
  }, []);

  if (!client || !userId) return null;

  const canCreate = selectedList.length >= 2 && groupName.trim().length > 0;

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center justify-between border-b border-border px-4 py-3">
        <Link href="/messages">
          <Button variant="ghost" size="icon" aria-label="Close">
            <X className="h-5 w-5" />
          </Button>
        </Link>
        <h1 className="text-lg font-bold">New group</h1>
        <Button
          variant="ghost"
          className="font-bold text-primary"
          disabled={!canCreate || creating}
          onClick={() =>
            void handleCreateGroup(groupName, selectedList, groupImageUri)
          }
        >
          {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create"}
        </Button>
      </header>

      <div className="space-y-3 border-b border-border px-4 py-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => imageInputRef.current?.click()}
            className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted"
            aria-label="Choose group photo"
          >
            {groupImageUri ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={groupImageUri}
                alt=""
                className="h-full w-full object-cover"
              />
            ) : (
              <Camera className="h-6 w-6 text-muted-foreground" />
            )}
          </button>
          <input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              pickGroupImage(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <input
            value={groupName}
            onChange={(e) => setGroupName(e.target.value)}
            placeholder="Group name"
            maxLength={80}
            className="min-w-0 flex-1 rounded-xl border border-border bg-card px-3 py-2.5 text-base font-semibold outline-none focus:ring-2 focus:ring-primary/30"
          />
        </div>
        <p className="text-sm text-muted-foreground">
          {selectedList.length} selected · min. 2 people
        </p>
      </div>

      <div className="flex items-center gap-2 border-b border-border px-4 py-2">
        <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search connections"
          className="flex-1 bg-transparent py-2 text-sm outline-none"
        />
      </div>

      <ul className="min-h-0 flex-1 overflow-y-auto">
        {filtered.length === 0 ? (
          <li className="px-4 py-12 text-center text-sm text-muted-foreground">
            Follow people to add them to a group
          </li>
        ) : (
          filtered.map((user) => {
            const checked = Boolean(selected[user.clerkId]);
            return (
              <li key={user.clerkId}>
                <button
                  type="button"
                  className="flex w-full items-center gap-3 border-b border-border px-4 py-3 text-left hover:bg-accent/40"
                  onClick={() => toggleMember(user)}
                >
                  <Image
                    src={avatarFor(user)}
                    alt=""
                    width={44}
                    height={44}
                    className="h-11 w-11 rounded-full object-cover"
                    unoptimized
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">
                      {accountDisplayName(user)}
                    </p>
                    <p className="truncate text-sm text-muted-foreground">
                      {formatNickHandle(user.nickName)}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "flex h-6 w-6 items-center justify-center rounded-full border-2",
                      checked
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border",
                    )}
                  >
                    {checked ? <Check className="h-3.5 w-3.5" /> : null}
                  </span>
                </button>
              </li>
            );
          })
        )}
      </ul>
    </div>
  );
}
