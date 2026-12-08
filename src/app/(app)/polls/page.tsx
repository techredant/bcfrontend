"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Heart, ListChecks, Lock, MessageCircle, Send, Share2, X } from "lucide-react";
import { useAuth } from "@/providers/auth-provider";
import { toast } from "sonner";
import { apiGet, apiPost } from "@/lib/api";
import { translatePostText, viewerLanguageTag } from "@/lib/translate-post";
import { useUserStore } from "@/stores/userStore";
import {
  PresenceAvatar,
  PresenceAudioLabel,
  PresenceLiveLabel,
} from "@/components/presence/presence-avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { VerifiedBadge } from "@/components/shared/VerifiedBadge";
import { formatNickHandle } from "@/lib/utils";
import { hasEacFeedLevels, hasKenyaFeedLevels } from "@/lib/onboarding";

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

type PollComment = {
  _id: string;
  pollId: string;
  userId: string;
  text: string;
  likes?: string[];
  createdAt?: string;
  user?: {
    firstName?: string;
    lastName?: string;
    nickName?: string;
    companyName?: string;
    image?: string;
    isVerified?: boolean;
  };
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
  onOpenComments,
}: {
  poll: Poll;
  userId?: string | null;
  busy: boolean;
  onVote: (pollId: string, optionId: string) => void;
  onOpenComments: (poll: Poll) => void;
}) {
  const name = creatorName(poll);
  const hasResults = poll.hasVoted || poll.status === "closed";
  const [question, setQuestion] = useState(poll.question);
  const [options, setOptions] = useState(poll.options);
  const [original, setOriginal] = useState(true);
  const [translating, setTranslating] = useState(false);

  useEffect(() => {
    setQuestion(poll.question);
    setOptions(poll.options);
    setOriginal(true);
  }, [poll]);

  const toggleTranslation = async () => {
    if (!original) {
      setQuestion(poll.question);
      setOptions(poll.options);
      setOriginal(true);
      return;
    }
    setTranslating(true);
    try {
      const target = viewerLanguageTag();
      const questionResult = await translatePostText(poll.question, target);
      const optionResults = await Promise.all(
        poll.options.map((option) => translatePostText(option.text, target)),
      );
      if (questionResult.translated) setQuestion(questionResult.text);
      setOptions(
        poll.options.map((option, index) => ({
          ...option,
          text: optionResults[index]?.translated ? optionResults[index].text : option.text,
        })),
      );
      setOriginal(false);
    } finally {
      setTranslating(false);
    }
  };

  return (
    <article className=" px-4 py-4 ">
      <div className="flex gap-3">
        <PresenceAvatar
          userId={poll.creatorId}
          size={44}
          image={poll.creator?.image}
          fallback={name}
          verified={poll.creator?.isVerified}
        />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-1 gap-y-0.5">
            <span className="font-bold">{name}</span>
            <PresenceLiveLabel userId={poll.creatorId} />
            <PresenceAudioLabel userId={poll.creatorId} />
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
            <h2 className="text-[15px] font-bold leading-snug">{question}</h2>
            {poll.verifiedOnly ? (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-primary/10 px-2 py-1 text-[11px] font-bold text-primary">
                <Lock className="h-3 w-3" />
                Verified
              </span>
            ) : null}
          </div>

          <div className="mt-3 space-y-2">
            {options.map((option) => {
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

          <button
            type="button"
            disabled={translating}
            onClick={() => void toggleTranslation()}
            className="mt-2 text-xs font-semibold text-primary disabled:opacity-50"
          >
            {translating ? "Translating…" : original ? "Translate" : "Show original"}
          </button>

          <div className="mt-3 flex items-center gap-4 text-sm text-muted-foreground">
            <span>{poll.totalVotes} {poll.totalVotes === 1 ? "vote" : "votes"}</span>
            <button
              type="button"
              onClick={() => onOpenComments(poll)}
              className="inline-flex items-center gap-1 transition-colors hover:text-foreground"
            >
              <MessageCircle className="h-4 w-4" />
              {poll.commentCount ?? 0}
            </button>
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

function commentAuthorName(comment: PollComment) {
  const user = comment.user;
  if (!user) return "Member";
  const full = `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim();
  return full || user.companyName || user.nickName || "Member";
}

function PollCommentsDialog({
  poll,
  open,
  onOpenChange,
  userId,
  onCommentAdded,
}: {
  poll: Poll | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId?: string | null;
  onCommentAdded: (pollId: string) => void;
}) {
  const { getToken } = useAuth();
  const [comments, setComments] = useState<PollComment[]>([]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [posting, setPosting] = useState(false);
  const [likeBusy, setLikeBusy] = useState<string | null>(null);

  const loadComments = useCallback(async () => {
    if (!poll?._id || !open) return;
    setLoading(true);
    try {
      const token = await getToken();
      const data = await apiGet<PollComment[]>(
        `/api/polls/${poll._id}/comments?limit=50`,
        token,
      );
      setComments(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("poll comments:", err);
      setComments([]);
    } finally {
      setLoading(false);
    }
  }, [getToken, open, poll?._id]);

  useEffect(() => {
    void loadComments();
  }, [loadComments]);

  const postComment = async () => {
    if (!poll?._id || !userId || !text.trim()) return;
    setPosting(true);
    try {
      const token = await getToken();
      const created = await apiPost<PollComment>(
        `/api/polls/${poll._id}/comments`,
        { userId, text: text.trim() },
        token,
      );
      setComments((prev) => [created, ...prev]);
      setText("");
      onCommentAdded(poll._id);
    } catch (err) {
      console.error("post poll comment:", err);
      toast.error("Could not post comment");
    } finally {
      setPosting(false);
    }
  };

  const likeComment = async (comment: PollComment) => {
    if (!poll?._id || !userId) {
      toast.error("Sign in to like comments");
      return;
    }
    setLikeBusy(comment._id);
    try {
      const token = await getToken();
      const updated = await apiPost<PollComment>(
        `/api/polls/${poll._id}/comments/${comment._id}/like`,
        { userId },
        token,
      );
      setComments((prev) =>
        prev.map((item) => (item._id === updated._id ? updated : item)),
      );
    } catch (err) {
      console.error("like poll comment:", err);
      toast.error("Could not like comment");
    } finally {
      setLikeBusy(null);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-80 bg-black/60 backdrop-blur-sm" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-80 flex max-h-[82vh] w-[min(560px,calc(100vw-24px))] -translate-x-1/2 -translate-y-1/2 flex-col rounded-3xl border border-border bg-background shadow-2xl outline-none">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <div>
              <Dialog.Title className="text-lg font-bold">Poll comments</Dialog.Title>
              {poll ? (
                <p className="line-clamp-1 text-sm text-muted-foreground">
                  {poll.question}
                </p>
              ) : null}
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                className="rounded-full p-2 hover:bg-muted"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </Dialog.Close>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {loading ? (
              <p className="p-8 text-center text-muted-foreground">
                Loading comments...
              </p>
            ) : comments.length === 0 ? (
              <p className="p-8 text-center text-muted-foreground">
                No comments yet. Start the conversation.
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {comments.map((comment) => {
                  const name = commentAuthorName(comment);
                  const liked = Boolean(userId && comment.likes?.includes(userId));
                  return (
                    <li key={comment._id} className="flex gap-3 px-4 py-3">
                      <PresenceAvatar
                        userId={comment.userId}
                        size={36}
                        image={comment.user?.image}
                        fallback={name}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1">
                          <span className="truncate text-sm font-bold">{name}</span>
                          {comment.user?.isVerified && <VerifiedBadge size={13} />}
                          {comment.user?.nickName ? (
                            <span className="truncate text-xs text-muted-foreground">
                              {formatNickHandle(comment.user.nickName)}
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-0.5 whitespace-pre-wrap text-sm">
                          {comment.text}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={likeBusy === comment._id}
                        onClick={() => void likeComment(comment)}
                        className={`flex shrink-0 flex-col items-center gap-1 rounded-full px-2 py-1 text-xs font-bold ${
                          liked ? "text-[#E0245E]" : "text-muted-foreground"
                        }`}
                        aria-label={liked ? "Unlike comment" : "Like comment"}
                      >
                        <Heart className={`h-4 w-4 ${liked ? "fill-[#E0245E]" : ""}`} />
                        {comment.likes?.length ?? 0}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="border-t border-border p-3">
            <div className="flex items-end gap-2">
              <textarea
                value={text}
                onChange={(event) => setText(event.target.value)}
                placeholder={userId ? "Add a comment" : "Sign in to comment"}
                disabled={!userId || posting}
                rows={2}
                className="min-h-11 flex-1 resize-none rounded-2xl border border-border bg-muted/40 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring disabled:opacity-60"
              />
              <button
                type="button"
                disabled={!userId || posting || !text.trim()}
                onClick={() => void postComment()}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground disabled:opacity-50"
                aria-label="Post comment"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function CreatePollDialog({
  open,
  onOpenChange,
  levelType,
  levelValue,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  levelType: string;
  levelValue: string;
  onCreated: () => void;
}) {
  const { getToken } = useAuth();
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", ""]);
  const [hours, setHours] = useState(24);
  const [anonymous, setAnonymous] = useState(false);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [posting, setPosting] = useState(false);

  const submit = async () => {
    const trimmed = options.map((item) => item.trim()).filter(Boolean);
    if (!question.trim() || trimmed.length < 2) {
      toast.error("Add a question and at least two options");
      return;
    }
    setPosting(true);
    try {
      const token = await getToken();
      await apiPost(
        "/api/polls",
        {
          question: question.trim(),
          options: trimmed.slice(0, 4),
          levelType,
          levelValue,
          expiresAt: new Date(Date.now() + hours * 60 * 60 * 1000).toISOString(),
          isAnonymous: anonymous,
          verifiedOnly,
        },
        token,
      );
      setQuestion("");
      setOptions(["", ""]);
      onOpenChange(false);
      onCreated();
      toast.success("Poll posted");
    } catch (err) {
      console.error(err);
      toast.error("Could not create poll");
    } finally {
      setPosting(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-full max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border bg-card p-4 shadow-xl outline-none">
          <Dialog.Title className="text-lg font-bold">New poll</Dialog.Title>
          <p className="mt-1 text-xs text-muted-foreground">
            {levelType} · {levelValue}
          </p>
          <textarea
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            placeholder="Ask a question"
            rows={3}
            className="mt-3 w-full resize-none rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none"
          />
          <div className="mt-3 space-y-2">
            {options.map((option, index) => (
              <input
                key={index}
                value={option}
                onChange={(event) =>
                  setOptions((prev) => prev.map((item, i) => (i === index ? event.target.value : item)))
                }
                placeholder={`Option ${index + 1}`}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none"
              />
            ))}
          </div>
          {options.length < 4 ? (
            <button
              type="button"
              className="mt-2 text-sm font-semibold text-primary"
              onClick={() => setOptions((prev) => [...prev, ""])}
            >
              Add option
            </button>
          ) : null}
          <label className="mt-3 block text-xs font-semibold text-muted-foreground">
            Ends in
            <select
              value={hours}
              onChange={(event) => setHours(Number(event.target.value))}
              className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
            >
              <option value={6}>6 hours</option>
              <option value={24}>1 day</option>
              <option value={72}>3 days</option>
              <option value={168}>7 days</option>
            </select>
          </label>
          <label className="mt-3 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={anonymous} onChange={(event) => setAnonymous(event.target.checked)} />
            Anonymous votes
          </label>
          <label className="mt-2 flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={verifiedOnly}
              onChange={(event) => setVerifiedOnly(event.target.checked)}
            />
            Verified voters only
          </label>
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" className="rounded-full px-3 py-1.5 text-sm" onClick={() => onOpenChange(false)}>
              Cancel
            </button>
            <button
              type="button"
              disabled={posting}
              onClick={() => void submit()}
              className="rounded-full bg-primary px-4 py-1.5 text-sm font-bold text-primary-foreground disabled:opacity-50"
            >
              {posting ? "Posting…" : "Post poll"}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export default function PollsPage() {
  const { getToken, userId } = useAuth();
  const currentLevel = useUserStore((s) => s.currentLevel);
  const userCountry = useUserStore((s) => s.userDetails?.country);
  const [tab, setTab] = useState<PollTab>("active");
  const [polls, setPolls] = useState<Poll[]>([]);
  const [loading, setLoading] = useState(true);
  const [voteBusy, setVoteBusy] = useState<string | null>(null);
  const [commentsPoll, setCommentsPoll] = useState<Poll | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const country = (userCountry ?? "").trim();
  const eac = hasEacFeedLevels(country);
  const kenya =
    !eac &&
    (!country ||
      hasKenyaFeedLevels(country) ||
      country.toUpperCase() === "KE");
  const levelType = kenya || eac ? currentLevel?.type ?? "home" : "national";
  const levelValue = kenya || eac
    ? currentLevel?.value ?? "Home"
    : country || "Kenya";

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
      if (country) params.set("country", country);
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
  }, [country, getToken, levelType, levelValue, tab, userId]);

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

  const incrementCommentCount = (pollId: string) => {
    setPolls((prev) =>
      prev.map((poll) =>
        poll._id === pollId
          ? { ...poll, commentCount: (poll.commentCount ?? 0) + 1 }
          : poll,
      ),
    );
    setCommentsPoll((poll) =>
      poll && poll._id === pollId
        ? { ...poll, commentCount: (poll.commentCount ?? 0) + 1 }
        : poll,
    );
  };

  return (
    <>
      <header className="sticky top-0 z-20  bg-background/80 backdrop-blur-md">
        <div className="flex items-center gap-3 px-4 py-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <ListChecks className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-bold">Polls</h1>
            <p className="text-sm text-muted-foreground">
              Vote on active community questions in {levelValue}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="rounded-full bg-primary px-3 py-1.5 text-sm font-bold text-primary-foreground"
          >
            New poll
          </button>
        </div>

        <nav className="flex ">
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
            onOpenComments={setCommentsPoll}
          />
        ))
      )}

      <CreatePollDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        levelType={levelType}
        levelValue={levelValue}
        onCreated={() => void load()}
      />

      <PollCommentsDialog
        poll={commentsPoll}
        open={Boolean(commentsPoll)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setCommentsPoll(null);
        }}
        userId={userId}
        onCommentAdded={incrementCommentCount}
      />
    </>
  );
}
