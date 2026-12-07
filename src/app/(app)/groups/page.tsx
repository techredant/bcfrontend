"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/providers/auth-provider";
import { useUserStore } from "@/stores/userStore";
import { toast } from "sonner";
import { Lock, Search, UsersRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  createCommunityGroup,
  listCommunityGroups,
  type CommunityGroup,
} from "@/lib/community-groups";

export default function GroupsPage() {
  const { getToken } = useAuth();
  const userDetails = useUserStore((s) => s.userDetails);
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [groups, setGroups] = useState<CommunityGroup[]>([]);
  const [mine, setMine] = useState<CommunityGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [privacy, setPrivacy] = useState<"public" | "private">("public");
  const [joinPolicy, setJoinPolicy] = useState<"open" | "request" | "invite">("open");
  const [whoCanPost, setWhoCanPost] = useState<"members" | "admins">("members");
  const [levelType, setLevelType] = useState<"ward" | "constituency" | "county" | "home">("home");
  const [coverImage, setCoverImage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getToken();
      const [discovered, joined] = await Promise.all([
        listCommunityGroups(token, {
          q: query,
          levelType: levelType === "home" ? undefined : levelType,
          levelValue: levelType === "home" ? undefined : levelValueFor(levelType, userDetails) || undefined,
        }),
        listCommunityGroups(token, { mine: true }),
      ]);
      setGroups(discovered.groups || []);
      setMine(joined.groups || []);
    } catch (err) {
      console.error(err);
      setGroups([]);
      setMine([]);
    } finally {
      setLoading(false);
    }
  }, [getToken, query, levelType, userDetails]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 200);
    return () => window.clearTimeout(timer);
  }, [load]);

  const onCreate = async () => {
    if (name.trim().length < 3) {
      toast.error("Group name must be at least 3 characters");
      return;
    }
    setCreating(true);
    try {
      const token = await getToken();
      const result = await createCommunityGroup(token, {
        name: name.trim(),
        description: description.trim(),
        privacy,
        joinPolicy: privacy === "private" && joinPolicy === "open" ? "request" : joinPolicy,
        whoCanPost,
        coverImage: coverImage.trim(),
        levelType,
        levelValue: levelValueFor(levelType, userDetails) || "home",
        locationLabel: locationLabelFor(userDetails),
      });
      toast.success("Group created");
      router.push(`/groups/${result.group._id}`);
    } catch (err) {
      console.error(err);
      toast.error("Couldn't create the group");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="min-h-screen pb-16">
      <header className="sticky top-0 z-20 border-b border-border/40 bg-background/90 backdrop-blur-md">
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <h1 className="text-xl font-bold tracking-tight">Groups</h1>
          <Button size="sm" onClick={() => setShowCreate((open) => !open)}>
            {showCreate ? "Close" : "New group"}
          </Button>
        </div>
      </header>

      <div className="space-y-4 px-4 py-4">
        {showCreate ? (
          <form
            className="space-y-3 rounded-2xl border border-border bg-card p-4"
            onSubmit={(event) => {
              event.preventDefault();
              void onCreate();
            }}
          >
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Group name"
              maxLength={60}
              className="w-full rounded-xl bg-muted/60 px-3 py-2 text-sm outline-none"
            />
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="What is this group about?"
              maxLength={500}
              rows={3}
              className="w-full resize-none rounded-xl bg-muted/60 px-3 py-2 text-sm outline-none"
            />
            <div className="grid grid-cols-2 gap-2 text-sm">
              <label className="space-y-1">
                <span className="text-xs font-semibold text-muted-foreground">Privacy</span>
                <select
                  value={privacy}
                  onChange={(event) => setPrivacy(event.target.value as "public" | "private")}
                  className="w-full rounded-xl bg-muted/60 px-3 py-2"
                >
                  <option value="public">Public</option>
                  <option value="private">Private</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-xs font-semibold text-muted-foreground">Joining</span>
                <select
                  value={joinPolicy}
                  onChange={(event) =>
                    setJoinPolicy(event.target.value as "open" | "request" | "invite")
                  }
                  className="w-full rounded-xl bg-muted/60 px-3 py-2"
                >
                  <option value="open">Open</option>
                  <option value="request">Request</option>
                  <option value="invite">Invite only</option>
                </select>
              </label>
            </div>
            <label className="block space-y-1 text-sm">
              <span className="text-xs font-semibold text-muted-foreground">Feed level</span>
              <select
                value={levelType}
                onChange={(event) =>
                  setLevelType(event.target.value as "ward" | "constituency" | "county" | "home")
                }
                className="w-full rounded-xl bg-muted/60 px-3 py-2"
              >
                <option value="ward">My Ward{userDetails?.ward ? ` · ${userDetails.ward}` : ""}</option>
                <option value="constituency">
                  My Constituency{userDetails?.constituency ? ` · ${userDetails.constituency}` : ""}
                </option>
                <option value="county">My County{userDetails?.county ? ` · ${userDetails.county}` : ""}</option>
                <option value="home">National</option>
              </select>
            </label>
            <input
              value={coverImage}
              onChange={(event) => setCoverImage(event.target.value)}
              placeholder="Cover image URL (optional)"
              className="w-full rounded-xl bg-muted/60 px-3 py-2 text-sm outline-none"
            />
            <label className="block space-y-1 text-sm">
              <span className="text-xs font-semibold text-muted-foreground">Who can post</span>
              <select
                value={whoCanPost}
                onChange={(event) => setWhoCanPost(event.target.value as "members" | "admins")}
                className="w-full rounded-xl bg-muted/60 px-3 py-2"
              >
                <option value="members">Members</option>
                <option value="admins">Admins</option>
              </select>
            </label>
            <Button type="submit" disabled={creating}>
              {creating ? "Creating…" : "Create group"}
            </Button>
          </form>
        ) : null}

        <div className="flex items-center gap-2 rounded-full bg-muted px-4 py-3">
          <Search className="h-4 w-4 text-muted-foreground" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search public groups"
            className="w-full bg-transparent text-sm outline-none"
          />
        </div>

        {mine.length > 0 ? (
          <section>
            <h2 className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
              Your groups
            </h2>
            <GroupList groups={mine} />
          </section>
        ) : null}

        <section>
          <h2 className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
            Discover
          </h2>
          {loading ? (
            <p className="py-8 text-sm text-muted-foreground">Loading groups…</p>
          ) : groups.length === 0 ? (
            <p className="py-8 text-sm text-muted-foreground">No public groups yet.</p>
          ) : (
            <GroupList groups={groups} />
          )}
        </section>
      </div>
    </div>
  );
}

function levelValueFor(
  levelType: "ward" | "constituency" | "county" | "home",
  user: { ward?: string; constituency?: string; county?: string; home?: string } | null | undefined,
) {
  if (levelType === "ward") return user?.ward || "";
  if (levelType === "constituency") return user?.constituency || "";
  if (levelType === "county") return user?.county || "";
  return user?.home || "home";
}

function locationLabelFor(
  user: { ward?: string; constituency?: string; county?: string } | null | undefined,
) {
  return [user?.ward, user?.constituency, user?.county].filter(Boolean).join(", ");
}

function GroupList({ groups }: { groups: CommunityGroup[] }) {
  return (
    <ul className="divide-y divide-border/60 overflow-hidden rounded-2xl border border-border bg-card">
      {groups.map((group) => (
        <li key={group._id}>
          <Link href={`/groups/${group._id}`} className="flex items-center gap-3 px-3 py-3 hover:bg-muted/40">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
              {group.privacy === "private" ? (
                <Lock className="h-4 w-4" />
              ) : (
                <UsersRound className="h-4 w-4" />
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-bold">{group.name}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {group.locationLabel || group.levelValue || "National"} ·{" "}
                {group.privacy === "private" ? "Private" : "Public"} · {group.memberCount}{" "}
                {group.memberCount === 1 ? "member" : "members"}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
