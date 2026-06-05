"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/providers/auth-provider";
import { useChatContext } from "stream-chat-react";
import {
  ArrowLeft,
  Camera,
  Loader2,
  LogOut,
  MoreHorizontal,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { PresenceAvatar } from "@/components/presence/presence-avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  buildGroupMemberRows,
  collectMemberIds,
  getGroupChannelName,
  isGroupAdmin,
  isGroupChannel,
  memberCountLabel,
  type GroupMemberRow,
} from "@/lib/group-chat";
import {
  canManageMember,
  demoteGroupAdmin,
  leaveGroup,
  promoteGroupAdmin,
  removeGroupMember,
  updateGroupIcon,
} from "@/lib/group-actions";
import { resolveChatDisplayName } from "@/lib/stream";
import { useChatMemberProfiles } from "@/providers/chat-member-profiles-provider";
import { toast } from "sonner";

function parseChannelId(raw: string | string[] | undefined): string {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value) return "";
  const decoded = decodeURIComponent(value);
  return decoded.includes(":") ? decoded.split(":")[1]! : decoded;
}

function MemberRow({
  item,
  isAdminViewer,
  onPromote,
  onDemote,
  onRemove,
}: {
  item: GroupMemberRow;
  isAdminViewer: boolean;
  onPromote: () => void;
  onDemote: () => void;
  onRemove: () => void;
}) {
  return (
    <div className="flex items-center gap-3 border-b border-border px-4 py-3">
      {item.image ? (
        <PresenceAvatar
          userId={item.userId}
          size={44}
          image={item.image}
          fallback={item.name}
        />
      ) : (
        <PresenceAvatar userId={item.userId} size={44} fallback={item.name}>
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-muted font-bold">
            {item.name.charAt(0).toUpperCase()}
          </div>
        </PresenceAvatar>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{item.name}</p>
        {item.isCreator ? (
          <p className="text-xs text-muted-foreground">Group creator</p>
        ) : null}
      </div>
      {item.role === "admin" ? (
        <span className="rounded-md bg-primary/15 px-2 py-0.5 text-xs font-bold text-primary">
          Admin
        </span>
      ) : null}
      {isAdminViewer && !item.isSelf ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-8 w-8">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {item.role === "admin" ? (
              <DropdownMenuItem onClick={onDemote}>
                Dismiss as admin
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem onClick={onPromote}>
                Make group admin
              </DropdownMenuItem>
            )}
            <DropdownMenuItem className="text-destructive" onClick={onRemove}>
              Remove from group
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
    </div>
  );
}

export default function GroupInfoPage() {
  const params = useParams();
  const router = useRouter();
  const { userId } = useAuth();
  const { client } = useChatContext();
  const { getProfile, ensureProfiles } = useChatMemberProfiles();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const channelId = parseChannelId(params.channelId);
  const myId = client?.userID ?? userId ?? "";

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [groupImage, setGroupImage] = useState<string | undefined>();

  const channel = useMemo(() => {
    if (!client || !channelId) return null;
    return client.channel("messaging", channelId);
  }, [client, channelId]);

  const refreshChannel = useCallback(async () => {
    if (!channel) return;
    await channel.watch();
    const data = channel.data as { image?: string } | undefined;
    setGroupImage(data?.image);
  }, [channel]);

  useEffect(() => {
    if (!channel || !myId) return;
    let cancelled = false;

    void (async () => {
      setLoading(true);
      try {
        await refreshChannel();
        if (!cancelled) {
          await ensureProfiles(collectMemberIds(channel, myId));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [channel, myId, refreshChannel, ensureProfiles]);

  const isGroup = channel ? isGroupChannel(channel, myId) : false;
  const iAmAdmin = channel ? isGroupAdmin(channel, myId) : false;
  const groupName = channel ? getGroupChannelName(channel) : "Group";

  const members = useMemo(() => {
    if (!channel || !myId) return [];
    return buildGroupMemberRows(channel, myId, (uid, streamName) =>
      resolveChatDisplayName(uid, streamName, getProfile(uid)),
    );
  }, [channel, myId, getProfile]);

  const myDisplayName = useMemo(() => {
    const me = members.find((m) => m.isSelf);
    if (me && me.name !== "You") return me.name;
    return resolveChatDisplayName(myId, client?.user?.name, getProfile(myId));
  }, [members, myId, client?.user?.name, getProfile]);

  const onPickIcon = async (file: File) => {
    if (!channel || !iAmAdmin) return;
    setBusy(true);
    try {
      const url = await updateGroupIcon(channel, file);
      setGroupImage(url ?? undefined);
      await refreshChannel();
    } catch {
      toast.error("Could not update group icon.");
    } finally {
      setBusy(false);
    }
  };

  const onMemberAction = async (
    member: GroupMemberRow,
    action: "promote" | "demote" | "remove",
  ) => {
    if (!channel || !canManageMember(channel, myId, member)) return;

    if (action === "remove") {
      if (
        !window.confirm(`Remove ${member.name} from this group?`)
      ) {
        return;
      }
    }

    setBusy(true);
    try {
      if (action === "promote") {
        await promoteGroupAdmin(channel, member.userId, member.name, myDisplayName);
      } else if (action === "demote") {
        await demoteGroupAdmin(channel, member.userId, member.name, myDisplayName);
      } else {
        await removeGroupMember(channel, member.userId, member.name, myDisplayName);
      }
      await refreshChannel();
    } catch {
      toast.error("Could not update member.");
    } finally {
      setBusy(false);
    }
  };

  const onLeaveGroup = async () => {
    if (!channel) return;
    if (
      !window.confirm(
        `Leave "${groupName}"? You will stop receiving messages from this group.`,
      )
    ) {
      return;
    }
    setBusy(true);
    try {
      await leaveGroup(channel, myId, myDisplayName);
      router.replace("/messages");
    } catch {
      toast.error("Could not leave the group.");
    } finally {
      setBusy(false);
    }
  };

  if (loading || !channel) {
    return (
      <div className="flex flex-1 items-center justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!isGroup) {
    return (
      <div className="px-4 py-16 text-center text-muted-foreground">
        Not a group channel
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <header className="grid grid-cols-[auto_1fr_auto] items-center border-b border-border px-2 py-2">
        <Link href={`/messages/${encodeURIComponent(channelId)}`}>
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <h1 className="text-center text-lg font-bold">Group info</h1>
        <div className="w-10" />
      </header>

      <div className="flex-1 overflow-y-auto">
        <div className="flex flex-col items-center px-4 py-6">
          <button
            type="button"
            className="relative"
            disabled={!iAmAdmin || busy}
            onClick={() => iAmAdmin && fileInputRef.current?.click()}
          >
            {groupImage ? (
              <Image
                src={groupImage}
                alt=""
                width={96}
                height={96}
                className="h-24 w-24 rounded-full object-cover"
                unoptimized
              />
            ) : (
              <div className="flex h-24 w-24 items-center justify-center rounded-full bg-muted">
                <Users className="h-10 w-10 text-primary" />
              </div>
            )}
            {iAmAdmin ? (
              <span className="absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <Camera className="h-4 w-4" />
              </span>
            ) : null}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void onPickIcon(file);
              e.target.value = "";
            }}
          />
          <h2 className="mt-4 text-center text-2xl font-extrabold">{groupName}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {memberCountLabel(channel)}
            {iAmAdmin ? " · You are an admin" : ""}
          </p>
          {iAmAdmin ? (
            <p className="mt-2 text-center text-xs text-muted-foreground">
              Click the photo to change the group icon
            </p>
          ) : null}
        </div>

        <h3 className="px-4 pb-2 text-sm font-bold">Members</h3>
        {members.map((item) => (
          <MemberRow
            key={item.userId}
            item={item}
            isAdminViewer={iAmAdmin}
            onPromote={() => void onMemberAction(item, "promote")}
            onDemote={() => void onMemberAction(item, "demote")}
            onRemove={() => void onMemberAction(item, "remove")}
          />
        ))}

        <div className="p-4">
          <Button
            variant="outline"
            className="w-full border-destructive text-destructive hover:bg-destructive/10"
            disabled={busy}
            onClick={() => void onLeaveGroup()}
          >
            <LogOut className="mr-2 h-4 w-4" />
            Exit group
          </Button>
        </div>
      </div>

      {busy ? (
        <div className="pointer-events-none fixed inset-0 flex items-center justify-center bg-black/30">
          <Loader2 className="h-10 w-10 animate-spin text-white" />
        </div>
      ) : null}
    </div>
  );
}
