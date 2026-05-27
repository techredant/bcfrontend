"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth, useUser } from "@clerk/nextjs";
import { useChatContext } from "stream-chat-react";
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  Loader2,
  Send,
  X,
} from "lucide-react";
import { apiGet, apiPut } from "@/lib/api";
import { sendStoryReplyToChat } from "@/lib/stream-story";
import {
  displayNameFromView,
  statusAvatarUri,
  statusDisplayName,
  type StatusDocument,
  type StatusViewRow,
} from "@/lib/status-user";
import { PresenceAvatar } from "@/components/presence/presence-avatar";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useUserStore } from "@/stores/userStore";
import type { AppUser } from "@/types/user";
import { cn } from "@/lib/utils";

function isVideoUrl(url: string): boolean {
  return /\.(mp4|webm|mov)(\?|$)/i.test(url);
}

export function StatusViewer() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { getToken } = useAuth();
  const { user: clerkUser } = useUser();
  const { client } = useChatContext();
  const userDetails = useUserStore((s) => s.userDetails);

  const userId = searchParams.get("user") ?? "";
  const userListStr = searchParams.get("userList");
  const userIndexNum = parseInt(searchParams.get("userIndex") ?? "0", 10);

  const allUserIds: string[] = useMemo(() => {
    if (!userListStr) return [];
    try {
      return JSON.parse(decodeURIComponent(userListStr)) as string[];
    } catch {
      return [];
    }
  }, [userListStr]);

  const viewerId = clerkUser?.id ?? null;

  const [statuses, setStatuses] = useState<StatusDocument[]>([]);
  const [loadedUserId, setLoadedUserId] = useState<string | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [mediaLoading, setMediaLoading] = useState(true);
  const [duration, setDuration] = useState(5000);
  const [progress, setProgress] = useState(0);
  const [viewsOpen, setViewsOpen] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [posterReplyText, setPosterReplyText] = useState("");
  const [replyFocused, setReplyFocused] = useState(false);
  const [sendingReply, setSendingReply] = useState(false);
  const [dmTarget, setDmTarget] = useState<StatusViewRow | null>(null);
  const [error, setError] = useState<string | null>(null);

  const progressStartRef = useRef(0);
  const progressAtPauseRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const storiesReady =
    !!userId && loadedUserId === userId && statuses.length > 0;
  const current = storiesReady ? statuses[currentIndex] : undefined;
  const slideKey = current?._id ? String(current._id) : null;
  const mediaUrl = current?.media?.[0];
  const isVideo = mediaUrl ? isVideoUrl(mediaUrl) : false;
  const hasMedia = (current?.media?.length ?? 0) > 0;

  const isStoryOwner = Boolean(
    viewerId && userId && String(viewerId) === String(userId),
  );

  const canMessagePoster =
    !!client?.userID &&
    !!viewerId &&
    !!userId &&
    !isStoryOwner &&
    String(viewerId) !== String(userId);

  const overlayBlocksProgress = viewsOpen || replyFocused;

  const viewCount = current?.views?.length ?? 0;

  const viewsSorted = useMemo(() => {
    const list = [...(current?.views ?? [])] as StatusViewRow[];
    return list.sort((a, b) => {
      const ta = new Date(b.viewedAt ?? 0).getTime();
      const tb = new Date(a.viewedAt ?? 0).getTime();
      return ta - tb;
    });
  }, [current?.views, current?._id]);

  const recordViewPayload = useCallback(() => {
    const me = String(viewerId ?? "");
    const u = (userDetails ?? {}) as Partial<AppUser>;
    return {
      userId: me,
      firstName: (clerkUser?.firstName ?? u.firstName ?? "").trim(),
      lastName: (clerkUser?.lastName ?? u.lastName ?? "").trim(),
      nickName: (u.nickName ?? "").trim(),
      companyName: (u.companyName ?? "").trim(),
      image: (clerkUser?.imageUrl ?? u.image ?? "").trim(),
    };
  }, [viewerId, clerkUser, userDetails]);

  const resetSlideProgress = useCallback(() => {
    progressAtPauseRef.current = 0;
    progressStartRef.current = 0;
    setProgress(0);
    setDuration(5000);
    setPaused(false);
  }, []);

  useEffect(() => {
    if (!userId) return;
    setStatuses([]);
    setLoadedUserId(null);
    setCurrentIndex(0);
    setMediaLoading(true);
    setViewsOpen(false);
    setReplyFocused(false);
    setReplyText("");
    setPosterReplyText("");
    resetSlideProgress();
  }, [userId, resetSlideProgress]);

  useEffect(() => {
    if (!userId) return;

    const controller = new AbortController();

    (async () => {
      try {
        const token = await getToken();
        const data = await apiGet<StatusDocument[]>(
          `/api/status/user/${encodeURIComponent(userId)}`,
          token,
          { signal: controller.signal },
        );
        if (controller.signal.aborted) return;

        const sorted = [...data].sort(
          (a, b) =>
            new Date(b.createdAt ?? 0).getTime() -
            new Date(a.createdAt ?? 0).getTime(),
        );
        setStatuses(sorted);
        setLoadedUserId(userId);
      } catch {
        /* ignore abort / network */
      }
    })();

    return () => controller.abort();
  }, [userId, getToken]);

  useEffect(() => {
    if (!storiesReady || !current?._id || !viewerId) return;

    const authorId = String(current.userId ?? "");
    const me = String(viewerId);
    if (authorId === me) return;

    const controller = new AbortController();

    (async () => {
      try {
        const token = await getToken();
        const updated = await apiPut<StatusDocument>(
          `/api/status/${current._id}/view`,
          recordViewPayload(),
          token,
        );
        if (controller.signal.aborted) return;
        setStatuses((prev) =>
          prev.map((s) => (s._id === updated._id ? updated : s)),
        );
      } catch {
        /* ignore */
      }
    })();

    return () => controller.abort();
  }, [
    storiesReady,
    currentIndex,
    current?._id,
    viewerId,
    current?.userId,
    recordViewPayload,
    getToken,
  ]);

  useEffect(() => {
    if (!slideKey) return;
    resetSlideProgress();
    setMediaLoading(hasMedia);
  }, [slideKey, hasMedia, resetSlideProgress]);

  useEffect(() => {
    if (!hasMedia) return;
    const fallback = setTimeout(() => setMediaLoading(false), 8000);
    return () => clearTimeout(fallback);
  }, [slideKey, hasMedia]);

  useEffect(() => {
    if (!slideKey || isVideo || !hasMedia) return;
    const quickReady = setTimeout(() => {
      setMediaLoading(false);
      setDuration(5000);
    }, 150);
    return () => clearTimeout(quickReady);
  }, [slideKey, isVideo, hasMedia]);

  const handleNext = useCallback(() => {
    if (currentIndex < statuses.length - 1) {
      setCurrentIndex((prev) => prev + 1);
      return;
    }

    if (allUserIds.length > 0 && userIndexNum < allUserIds.length - 1) {
      const nextIndex = userIndexNum + 1;
      const nextUserId = allUserIds[nextIndex];
      const encodedList = encodeURIComponent(JSON.stringify(allUserIds));
      router.replace(
        `/status/view?user=${encodeURIComponent(nextUserId)}&userList=${encodedList}&userIndex=${nextIndex}`,
      );
      return;
    }

    router.replace("/status");
  }, [currentIndex, statuses.length, allUserIds, userIndexNum, router]);

  const handlePrev = useCallback(() => {
    if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
    }
  }, [currentIndex]);

  useEffect(() => {
    if (
      !storiesReady ||
      paused ||
      mediaLoading ||
      overlayBlocksProgress ||
      !duration
    ) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      return;
    }

    const from = progressAtPauseRef.current;
    progressStartRef.current = performance.now() - from * duration;

    const tick = (now: number) => {
      const elapsed = now - progressStartRef.current;
      const value = Math.min(elapsed / duration, 1);
      setProgress(value);

      if (value >= 1) {
        progressAtPauseRef.current = 0;
        handleNext();
        return;
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [
    storiesReady,
    paused,
    mediaLoading,
    overlayBlocksProgress,
    duration,
    slideKey,
    handleNext,
  ]);

  const pauseProgress = () => {
    progressAtPauseRef.current = progress;
    setPaused(true);
  };

  const resumeProgress = () => {
    if (overlayBlocksProgress) return;
    setPaused(false);
  };

  const sendStoryReply = async (
    target: {
      clerkId: string;
      firstName?: string;
      lastName?: string;
      companyName?: string;
      nickName?: string;
      image?: string;
    },
    messageText: string,
    onSent?: () => void,
  ) => {
    if (!client?.userID || !messageText.trim()) return;

    setSendingReply(true);
    setError(null);
    try {
      const chatPath = await sendStoryReplyToChat(
        client,
        client.userID,
        target,
        current ?? null,
        messageText,
      );
      onSent?.();
      router.push(chatPath);
    } catch (err) {
      console.error(err);
      setError("Could not send message. Try again.");
    } finally {
      setSendingReply(false);
    }
  };

  const sendDmToPoster = async () => {
    const body = posterReplyText.trim();
    if (!body || !userId) return;

    const author = statuses[0] ?? current;
    await sendStoryReply(
      {
        clerkId: String(userId),
        firstName: author?.firstName,
        lastName: author?.lastName,
        companyName: author?.companyName,
        nickName: author?.nickName,
        image: author?.image,
      },
      body,
      () => setPosterReplyText(""),
    );
  };

  const sendDmToTarget = async () => {
    const targetId = dmTarget?.userId;
    const body = replyText.trim();
    if (!targetId || !body) return;

    await sendStoryReply(
      {
        clerkId: String(targetId),
        firstName: dmTarget?.firstName,
        lastName: dmTarget?.lastName,
        companyName: dmTarget?.companyName,
        nickName: dmTarget?.nickName,
        image: dmTarget?.image,
      },
      body,
      () => {
        setReplyText("");
        setViewsOpen(false);
        setDmTarget(null);
      },
    );
  };

  useEffect(() => {
    if (loadedUserId === userId && statuses.length === 0) {
      router.replace("/status");
    }
  }, [loadedUserId, userId, statuses.length, router]);

  if (!userId) {
    router.replace("/status");
    return null;
  }

  if (!storiesReady || !current) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black">
        <Loader2 className="h-8 w-8 animate-spin text-white" />
      </div>
    );
  }

  const posterName = statusDisplayName(current);
  const posterImage = statusAvatarUri(current);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black text-white">
      <div className="absolute left-0 right-0 top-0 z-20 flex gap-1 px-2 pt-3">
        {statuses.map((_, i) => (
          <div
            key={i}
            className="h-0.5 flex-1 overflow-hidden rounded-full bg-white/30"
          >
            <div
              className="h-full bg-white transition-[width] duration-75 ease-linear"
              style={{
                width:
                  i === currentIndex
                    ? `${progress * 100}%`
                    : i < currentIndex
                      ? "100%"
                      : "0%",
              }}
            />
          </div>
        ))}
      </div>

      <div className="absolute left-2 right-14 top-12 z-20 flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => router.replace("/status")}
          className="flex h-10 w-10 items-center justify-center"
          aria-label="Back"
        >
          <ArrowLeft className="h-6 w-6" />
        </button>
        <PresenceAvatar userId={current.userId} size={36} image={posterImage}>
          <Avatar className="h-9 w-9 border border-white/30">
            <AvatarImage src={posterImage} />
            <AvatarFallback>{posterName[0]?.toUpperCase()}</AvatarFallback>
          </Avatar>
        </PresenceAvatar>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-bold">{posterName}</p>
          <p className="text-[11px] text-white/75">
            {current.createdAt
              ? new Date(current.createdAt).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })
              : ""}
          </p>
        </div>
      </div>

      {isStoryOwner && (
        <button
          type="button"
          onClick={() => {
            setViewsOpen(true);
            setPaused(true);
            progressAtPauseRef.current = progress;
          }}
          className="absolute bottom-12 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-black/55 px-3.5 py-2"
        >
          <Eye className="h-[18px] w-[18px]" />
          <span className="text-sm font-medium">{viewCount}</span>
        </button>
      )}

      <div className="relative flex flex-1 items-center justify-center">
        {hasMedia && mediaUrl ? (
          isVideo ? (
            <video
              ref={videoRef}
              key={slideKey}
              src={mediaUrl}
              className={cn(
                "max-h-[85vh] w-full object-contain",
                mediaLoading && "opacity-0",
              )}
              autoPlay
              playsInline
              onLoadedMetadata={(e) => {
                setMediaLoading(false);
                const ms = Math.min(
                  Math.max(e.currentTarget.duration * 1000, 3000),
                  60000,
                );
                setDuration(ms);
                progressAtPauseRef.current = 0;
                setProgress(0);
              }}
              onLoadStart={() => setMediaLoading(true)}
            />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={slideKey}
              src={mediaUrl}
              alt=""
              className={cn(
                "max-h-[85vh] w-full object-contain",
                mediaLoading && "opacity-0",
              )}
              onLoad={() => {
                setMediaLoading(false);
                setDuration(5000);
                progressAtPauseRef.current = 0;
                setProgress(0);
              }}
              onLoadStart={() => setMediaLoading(true)}
            />
          )
        ) : null}

        {mediaLoading && hasMedia && (
          <Loader2 className="absolute h-10 w-10 animate-spin text-white" />
        )}

        {current.caption && (
          <div
            className={cn(
              "pointer-events-none absolute inset-0 flex px-7",
              hasMedia ? "items-end pb-28" : "items-center justify-center",
            )}
            style={{
              backgroundColor: hasMedia
                ? "transparent"
                : (current.backgroundColor ?? "#075E54"),
            }}
          >
            <p
              className={cn(
                "w-full text-center font-semibold text-white",
                hasMedia ? "text-lg" : "text-[28px] leading-snug",
              )}
            >
              {current.caption}
            </p>
          </div>
        )}

        {!hasMedia && !current.caption && (
          <div
            className="absolute inset-0"
            style={{ backgroundColor: current.backgroundColor ?? "#075E54" }}
          />
        )}
      </div>

      <div className="absolute inset-0 z-10 flex">
        <button
          type="button"
          className="h-full w-1/3"
          aria-label="Previous"
          onClick={handlePrev}
          onMouseDown={pauseProgress}
          onMouseUp={resumeProgress}
          onMouseLeave={resumeProgress}
          onTouchStart={pauseProgress}
          onTouchEnd={resumeProgress}
        />
        <button
          type="button"
          className="h-full flex-1"
          aria-label="Next"
          onClick={handleNext}
          onMouseDown={pauseProgress}
          onMouseUp={resumeProgress}
          onMouseLeave={resumeProgress}
          onTouchStart={pauseProgress}
          onTouchEnd={resumeProgress}
        />
      </div>

      {canMessagePoster && (
        <div className="absolute bottom-0 left-0 right-0 z-30 flex items-end gap-2 bg-gradient-to-t from-black/80 to-transparent px-3 pb-4 pt-8">
          {error && (
            <p className="absolute -top-1 left-3 right-3 text-center text-xs text-red-300">
              {error}
            </p>
          )}
          <textarea
            value={posterReplyText}
            onChange={(e) => setPosterReplyText(e.target.value)}
            placeholder="Reply…"
            rows={1}
            maxLength={2000}
            onFocus={() => {
              setReplyFocused(true);
              setPaused(true);
              progressAtPauseRef.current = progress;
            }}
            onBlur={() => {
              setReplyFocused(false);
              setPaused(false);
            }}
            className="max-h-24 min-h-10 flex-1 resize-none rounded-full border-0 bg-white/12 px-3.5 py-2.5 text-sm text-white placeholder:text-white/50 focus:outline-none focus:ring-0"
          />
          <button
            type="button"
            onClick={() => void sendDmToPoster()}
            disabled={sendingReply || !posterReplyText.trim()}
            className="flex h-10 w-10 shrink-0 items-center justify-center disabled:opacity-40"
            aria-label="Send reply"
          >
            {sendingReply ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <Send className="h-5 w-5" />
            )}
          </button>
        </div>
      )}

      {viewsOpen && (
        <div className="absolute inset-0 z-40 flex flex-col justify-end bg-black/50">
          <button
            type="button"
            className="flex-1"
            aria-label="Close views"
            onClick={() => {
              setViewsOpen(false);
              setDmTarget(null);
              setReplyText("");
              setPaused(false);
            }}
          />
          <div className="max-h-[70vh] rounded-t-2xl bg-background text-foreground shadow-xl">
            <div className="mx-auto my-2 h-1 w-10 rounded-full bg-muted" />
            <div className="flex items-center justify-between px-4 pb-2">
              <h2 className="text-lg font-semibold">
                Viewed by ({viewCount})
              </h2>
              <button
                type="button"
                onClick={() => {
                  setViewsOpen(false);
                  setDmTarget(null);
                  setReplyText("");
                  setPaused(false);
                }}
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <ul className="max-h-[34vh] overflow-y-auto px-2">
              {viewsSorted.length === 0 ? (
                <li className="px-4 py-6 text-center text-sm text-muted-foreground">
                  No views yet
                </li>
              ) : (
                viewsSorted.map((item, index) => {
                  const label = displayNameFromView(item);
                  const selected =
                    dmTarget &&
                    String(dmTarget.userId) === String(item.userId);

                  return (
                    <li key={`${item.userId}-${index}`}>
                      <button
                        type="button"
                        onClick={() => setDmTarget(item)}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left",
                          selected && "bg-accent",
                        )}
                      >
                        <PresenceAvatar
                          userId={item.userId}
                          size={40}
                          image={item.image}
                          fallback={label}
                        >
                          <Avatar className="h-10 w-10">
                            <AvatarImage src={item.image} />
                            <AvatarFallback>
                              {label[0]?.toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                        </PresenceAvatar>
                        <span className="min-w-0 flex-1 truncate font-medium">
                          {label}
                        </span>
                        {selected && (
                          <CheckCircle2 className="h-5 w-5 shrink-0 text-green-500" />
                        )}
                      </button>
                    </li>
                  );
                })
              )}
            </ul>

            {dmTarget && (
              <p className="px-4 pt-2 text-[11px] text-muted-foreground">
                Replying to {displayNameFromView(dmTarget)}
              </p>
            )}

            <div className="flex items-end gap-2 border-t border-border px-3 py-3">
              <textarea
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder={
                  dmTarget ? "Message…" : "Tap a viewer, then type…"
                }
                rows={2}
                maxLength={2000}
                className="min-h-10 flex-1 resize-none rounded-xl border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
              />
              <button
                type="button"
                onClick={() => void sendDmToTarget()}
                disabled={sendingReply || !replyText.trim() || !dmTarget}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground disabled:opacity-40"
                aria-label="Send message"
              >
                {sendingReply ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <Send className="h-5 w-5" />
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
