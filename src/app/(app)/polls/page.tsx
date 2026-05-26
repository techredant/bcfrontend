"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ListChecks, Lock, MessageCircle, Share2 } from "lucide-react";
import { useAuth } from "@clerk/nextjs";
import { toast } from "sonner";
import { apiGet, apiPost } from "@/lib/api";
import { useUserStore } from "@/stores/userStore";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { VerifiedBadge } from "@/components/shared/VerifiedBadge";
import { formatNickHandle } from "@/lib/utils";

type PollTab = "active" | "trending" | "closed";

type PollOption = {
  _id: string;
  text: string;
  voteCount: number;
  percent?: number;
};

type Poll = {
  _id: string;
  question: string;
  options: PollOption[];
  creatorId: string;
  creator?: {
    firstName?: string;
    lastName?: string;
    nickName?: string;
    companyName?: string;
    image?: string;
    isVerified?: boolean;
  };
  levelType: string;
  levelValue: string;
  status: "active" | "closed";
  expiresAt: string;
  totalVotes: number;
  shareCount?: number;
  commentCount?: number;
  verifiedOnly?: boolean;
  hasVoted?: boolean;
  myVoteOptionId?: string | null;
};

function upsertPoll(list: Poll[], poll: Poll) {
  const index = list.findIndex((item) => item._id === poll._id);
  if (index < 0) return [poll, ...list];
  const next = [...list];
  next[index] = poll;
  return next;
}

function creatorName(poll: Poll) {
  const creator = poll.creator;
  if (!creator) return "Community member";
  const full = `${creator.firstName ?? ""} ${creator.lastName ?? ""}`.trim();
  return full || creator.companyName || creator.nickName || "Community member";
}

function timeLeftLabel(expiresAt: string, status: Poll["status"]) {
  if (status === "closed") return "Ended";
  const ms = new Date(expiresAt).getTime() - Date.now();
  if (ms <= 0) return "Ending now";
  const hours = Math.floor(ms / 3_600_000);
  if (hours >= 24) return `${Math.floor(hours / 24)}d left`;
  if (hours >= 1) return `${hours}h left`;
  return `${Math.max(1, Math.floor(ms / 60_000))}m left`;
}

function PollCard({
  poll,
  userId,
  busy,
  onVote,
}: {
  poll: Poll;
  userId?: string | null;
  busy: boolean;
  onVote: (pollId: string, optionId: string) => void;
}) {
  const name = creatorName(poll);
  const hasResults = poll.hasVoted || poll.status === "closed";

  return (
    <article className="border-b border-border px-4 py-4">
      <div className="flex gap-3">
        <Avatar className="h-11 w-11 shrink-0">
          <AvatarImage src={poll.creator?.image} />
          <AvatarFallback>{name[0]?.toUpperCase() ?? "?"}</AvatarFallback>
        </Avatar>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-1 gap-y-0.5">
            <span className="font-bold">{name}</span>
            {poll.creator?.isVerified && <VerifiedBadge size={14} />}
            {poll.creator?.nickName ? (
              <span className="text-sm text-muted-foreground">
                {formatNickHandle(poll.creator.nickName)}
              </span>
            ) : null}
            <span className="text-sm text-muted-foreground">·</span>
            <span className="text-sm text-muted-foreground">
              {timeLeftLabel(poll.expiresAt, poll.status)}
            </span>
          </div>

          <div className="mt-2 flex items-start justify-between gap-3">
            <h2 className="text-[15px] font-bold leading-snug">{poll.question}</h2>
            {poll.verifiedOnly ? (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-primary/10 px-2 py-1 text-[11px] font-bold text-primary">
                <Lock className="h-3 w-3" />
                Verified
              </span>
            ) : null}
          </div>

          <div className="mt-3 space-y-2">
            {poll.options.map((option) => {
              const selected = poll.myVoteOptionId === option._id;
              const percent = option.percent ?? 0;
              return (
                <button
                  key={option._id}
                  type="button"
                  disabled={!userId || busy || poll.status === "closed" || poll.hasVoted}
                  onClick={() => onVote(poll._id, option._id)}
                  className={`relative w-full overflow-hidden rounded-2xl border px-3 py-2.5 text-left transition-colors disabled:cursor-default ${
                    selected
                      ? "border-primary bg-primary/10"
                      : "border-border bg-muted/20 hover:bg-muted/40"
                  }`}
                >
                  {hasResults ? (
                    <span
                      className="absolute inset-y-0 left-0 bg-primary/15 transition-all"
                      style={{ width: `${Math.min(Math.max(percent, 0), 100)}%` }}
                    />
                  ) : null}
                  <span className="relative flex items-center justify-between gap-3">
                    <span className="font-semibold">{option.text}</span>
                    {hasResults ? (
                      <span className="text-sm font-extrabold tabular-nums">
                        {percent.toFixed(percent % 1 === 0 ? 0 : 1)}%
                      </span>
                    ) : null}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex items-center gap-4 text-sm text-muted-foreground">
            <span>{poll.totalVotes} {poll.totalVotes === 1 ? "vote" : "votes"}</span>
            <span className="inline-flex items-center gap-1">
              <MessageCircle className="h-4 w-4" />
              {poll.commentCount ?? 0}
            </span>
            <span className="inline-flex items-center gap-1">
              <Share2 className="h-4 w-4" />
              {poll.shareCount ?? 0}
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}

export default function PollsPage() {
  const { getToken, userId } = useAuth();
  const currentLevel = useUserStore((s) => s.currentLevel);
  const [tab, setTab] = useState<PollTab>("active");
  const [polls, setPolls] = useState<Poll[]>([]);
  const [loading, setLoading] = useState(true);
  const [voteBusy, setVoteBusy] = useState<string | null>(null);

  const levelType = currentLevel?.type ?? "home";
  const levelValue = currentLevel?.value ?? "Kenya";

  const tabs = useMemo(
    (): { key: PollTab; label: string }[] => [
      { key: "active", label: "Active" },
      { key: "trending", label: "Trending" },
      { key: "closed", label: "Ended" },
    ],
    [],
  );

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getToken();
      const params = new URLSearchParams({
        levelType,
        levelValue,
        userId: userId ?? "",
        tab,
        limit: "30",
      });
      const path =
        tab === "trending"
          ? `/api/polls/trending?${params.toString()}`
          : `/api/polls?${params.toString()}`;
      const data = await apiGet<Poll[]>(path, token);
      setPolls(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("polls load:", err);
      setPolls([]);
    } finally {
      setLoading(false);
    }
  }, [getToken, levelType, levelValue, tab, userId]);

  useEffect(() => {
    void load();
  }, [load]);

  const vote = async (pollId: string, optionId: string) => {
    if (!userId) {
      toast.error("Sign in to vote");
      return;
    }

    setVoteBusy(`${pollId}:${optionId}`);
    try {
      const token = await getToken();
      const updated = await apiPost<Poll>(
        `/api/polls/${pollId}/vote`,
        { userId, optionId },
        token,
      );
      setPolls((prev) => upsertPoll(prev, updated));
    } catch (err) {
      console.error("poll vote:", err);
      toast.error("Could not submit vote");
    } finally {
      setVoteBusy(null);
    }
  };

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-border bg-background/80 backdrop-blur-md">
        <div className="flex items-center gap-3 px-4 py-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <ListChecks className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-xl font-bold">Polls</h1>
            <p className="text-sm text-muted-foreground">
              Vote on active community questions in {levelValue}
            </p>
          </div>
        </div>

        <nav className="flex border-t border-border">
          {tabs.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`flex-1 border-b-2 px-3 py-3 text-sm font-bold transition-colors ${
                tab === item.key
                  ? "border-primary text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </header>

      {loading ? (
        <div className="space-y-4 p-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="space-y-3">
              <div className="flex items-center gap-3">
                <Skeleton className="h-11 w-11 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3.5 w-36 rounded-full" />
                  <Skeleton className="h-3 w-24 rounded-full" />
                </div>
              </div>
              <Skeleton className="h-5 w-4/5 rounded-full" />
              <Skeleton className="h-11 w-full rounded-2xl" />
              <Skeleton className="h-11 w-full rounded-2xl" />
            </div>
          ))}
        </div>
      ) : polls.length === 0 ? (
        <div className="mx-4 my-16 rounded-3xl bg-muted/30 px-6 py-12 text-center">
          <ListChecks className="mx-auto h-10 w-10 text-muted-foreground/70" />
          <p className="mt-3 text-lg font-semibold">
            No {tab} polls for {levelType} · {levelValue}
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            Polls from your level will appear here once people start voting.
          </p>
        </div>
      ) : (
        polls.map((poll) => (
          <PollCard
            key={poll._id}
            poll={poll}
            userId={userId}
            busy={voteBusy?.startsWith(`${poll._id}:`) ?? false}
            onVote={vote}
          />
        ))
      )}
    </>
  );
}
