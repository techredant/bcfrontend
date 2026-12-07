"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth, useUser } from "@/providers/auth-provider";
import { useChatContext } from "stream-chat-react";
import { CheckCircle2, Eye, Flag, Heart, Loader2, Send, X } from "lucide-react";
import { apiGet, apiPost, apiPut } from "@/lib/api";
import { toast } from "sonner";
import { sendStoryReplyToChat } from "@/lib/stream-story";
import {
  displayNameFromView,
  resolveStatusProfileImage,
  sortStatusesForViewer,
  statusDisplayName,
  type StatusDocument,
  type StatusViewRow,
} from "@/lib/status-user";
import { PresenceAvatar } from "@/components/presence/presence-avatar";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useUserStore } from "@/stores/userStore";
import { useFeedStore } from "@/stores/feedStore";
import type { AppUser } from "@/types/user";
import { cn } from "@/lib/utils";
import { readStatusCache, writeStatusCache } from "@/lib/status-cache";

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
  const feedPosts = useFeedStore((s) => s.posts);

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

  const [statuses, setStatuses] = useState<StatusDocument[]>(
    () => readStatusCache(userId) ?? [],
  );
  const [loadedUserId, setLoadedUserId] = useState<string | null>(() => {
    const cached = userId ? readStatusCache(userId) : undefined;
    return cached?.length ? userId : null;
  });
  const [currentIndex, setCurrentIndex] = useState(0);
  const [playbackPaused, setPlaybackPaused] = useState(false);
  const [mediaLoading, setMediaLoading] = useState(false);
  const [viewsOpen, setViewsOpen] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [posterReplyText, setPosterReplyText] = useState("");
  const [replyFocused, setReplyFocused] = useState(false);
  const [sendingReply, setSendingReply] = useState(false);
  const [dmTarget, setDmTarget] = useState<StatusViewRow | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [reporting, setReporting] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);

  const storiesReady = !!userId && statuses.length > 0;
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

  const overlayBlocksPlayback = viewsOpen || replyFocused || playbackPaused || reportOpen;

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

  useEffect(() => {
    if (!userId) return;
    const cached = readStatusCache(userId);
    setCurrentIndex(0);
    setMediaLoading(false);
    setPlaybackPaused(false);
    setViewsOpen(false);
    setReplyFocused(false);
    setReplyText("");
    setPosterReplyText("");
    if (cached?.length) {
      setStatuses(cached);
      setLoadedUserId(userId);
    } else {
      setStatuses([]);
      setLoadedUserId(null);
    }
  }, [userId]);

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

        const sorted = sortStatusesForViewer(data);
        writeStatusCache(userId, sorted);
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

    const alreadyViewed = (current.views ?? []).some(
      (v) => String(v.userId) === me,
    );
    if (!alreadyViewed) {
      const payload = recordViewPayload();
      setStatuses((prev) =>
        prev.map((s) =>
          s._id === current._id
            ? {
                ...s,
                views: [
                  ...(s.views ?? []),
                  { ...payload, viewedAt: new Date().toISOString() },
                ],
              }
            : s,
        ),
      );
    }

    const controller = new AbortController();

    (async () => {
      try {
        const token = await getToken();
        await apiPut<StatusDocument>(
          `/api/status/${current._id}/view`,
          recordViewPayload(),
          token,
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
    setMediaLoading(isVideo && hasMedia);
  }, [slideKey, isVideo, hasMedia]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el || !isVideo) return;
    if (overlayBlocksPlayback) {
      el.pause();
      return;
    }
    void el.play().catch(() => {});
  }, [overlayBlocksPlayback, slideKey, isVideo]);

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

  const goToPrevUser = useCallback(() => {
    if (allUserIds.length > 0 && userIndexNum > 0) {
      const prevIndex = userIndexNum - 1;
      const prevUserId = allUserIds[prevIndex];
      const encodedList = encodeURIComponent(JSON.stringify(allUserIds));
      router.replace(
        `/status/view?user=${encodeURIComponent(prevUserId)}&userList=${encodedList}&userIndex=${prevIndex}`,
      );
    }
  }, [allUserIds, userIndexNum, router]);

  const handlePrev = useCallback(() => {
    if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
      return;
    }
    goToPrevUser();
  }, [currentIndex, goToPrevUser]);

  const swipeStartX = useRef<number | null>(null);

  const onSwipeTouchStart = (clientX: number) => {
    swipeStartX.current = clientX;
  };

  const onSwipeTouchEnd = (clientX: number) => {
    if (swipeStartX.current == null) return;
    const dx = clientX - swipeStartX.current;
    swipeStartX.current = null;
    if (dx < -48) handleNext();
    else if (dx > 48) handlePrev();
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

  const awaitingFirstFetch = !storiesReady && loadedUserId !== userId;

  if (awaitingFirstFetch) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black">
        <Loader2 className="h-6 w-6 animate-spin text-white/90" />
      </div>
    );
  }

  if (!current) {
    return null;
  }

  const posterName = statusDisplayName(current);
  const posterImage = resolveStatusProfileImage(userId, current, {
    selfUserId: viewerId,
    selfImage: userDetails?.image ?? clerkUser?.imageUrl ?? null,
    posts: feedPosts,
  });

  const liked = Boolean(viewerId && current.likes?.includes(viewerId));

  const toggleLike = async () => {
    if (!viewerId || !current?._id) return;
    try {
      const token = await getToken();
      const updated = await apiPut<StatusDocument>(
        `/api/status/${current._id}/like`,
        { userId: viewerId },
        token,
      );
      setStatuses((prev) =>
        prev.map((item) =>
          item._id === current._id
            ? { ...item, likes: updated.likes ?? item.likes }
            : item,
        ),
      );
    } catch (err) {
      console.error(err);
      toast.error("Could not react");
    }
  };

  const submitReport = async (reason: string) => {
    if (!current?._id) return;
    setReporting(true);
    try {
      const token = await getToken();
      await apiPost(`/api/status/${current._id}/report`, { reason }, token);
      setReportOpen(false);
      toast.success("Report submitted");
    } catch (err) {
      console.error(err);
      toast.error("Could not report this status");
    } finally {
      setReporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black text-white">
      <div className="absolute left-2 right-14 top-3 z-20 flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => router.replace("/status")}
          className="flex h-10 w-10 items-center justify-center"
          aria-label="Back"
        >
          <X className="h-6 w-6" />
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

      <div className="absolute bottom-12 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2">
        {!isStoryOwner ? (
          <>
            <button
              type="button"
              onClick={() => void toggleLike()}
              className="flex items-center gap-1.5 rounded-full bg-black/55 px-3.5 py-2"
              aria-label="React"
            >
              <Heart className={cn("h-[18px] w-[18px]", liked && "fill-red-500 text-red-500")} />
              <span className="text-sm font-medium">{current.likes?.length ?? 0}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setReportOpen(true);
                setPlaybackPaused(true);
              }}
              className="flex items-center gap-1.5 rounded-full bg-black/55 px-3.5 py-2"
              aria-label="Report"
            >
              <Flag className="h-[18px] w-[18px]" />
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => {
              setViewsOpen(true);
              setPlaybackPaused(true);
            }}
            className="flex items-center gap-1.5 rounded-full bg-black/55 px-3.5 py-2"
          >
            <Eye className="h-[18px] w-[18px]" />
            <span className="text-sm font-medium">{viewCount}</span>
          </button>
        )}
      </div>

      <div
        className="relative flex flex-1 touch-pan-y items-center justify-center"
        onTouchStart={(e) => onSwipeTouchStart(e.touches[0]?.clientX ?? 0)}
        onTouchEnd={(e) =>
          onSwipeTouchEnd(e.changedTouches[0]?.clientX ?? 0)
        }
        onPointerDown={(e) => onSwipeTouchStart(e.clientX)}
        onPointerUp={(e) => onSwipeTouchEnd(e.clientX)}
      >
        {hasMedia && mediaUrl ? (
          isVideo ? (
            <video
              ref={videoRef}
              key={slideKey}
              src={mediaUrl}
              className="max-h-[85vh] w-full object-contain"
              autoPlay
              loop
              playsInline
              onLoadStart={() => setMediaLoading(true)}
              onLoadedData={() => setMediaLoading(false)}
            />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={slideKey}
              src={mediaUrl}
              alt=""
              className="max-h-[85vh] w-full object-contain"
              onLoad={() => setMediaLoading(false)}
            />
          )
        ) : null}

        {mediaLoading && isVideo && hasMedia ? (
          <Loader2 className="absolute h-6 w-6 animate-spin text-white/80" />
        ) : null}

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
              setPlaybackPaused(true);
            }}
            onBlur={() => {
              setReplyFocused(false);
              setPlaybackPaused(false);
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
              setPlaybackPaused(false);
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
                  setPlaybackPaused(false);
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
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">{label}</span>
                          {item.companyName &&
                          item.companyName.trim() &&
                          item.companyName.trim() !== label ? (
                            <span className="block truncate text-xs text-muted-foreground">
                              {item.companyName}
                            </span>
                          ) : null}
                          {item.viewedAt ? (
                            <span className="block text-[11px] text-muted-foreground">
                              {new Date(item.viewedAt).toLocaleString()}
                            </span>
                          ) : null}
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

      {reportOpen && (
        <div className="absolute inset-0 z-40 flex flex-col justify-end bg-black/50">
          <button
            type="button"
            className="flex-1"
            aria-label="Close report"
            onClick={() => {
              setReportOpen(false);
              setPlaybackPaused(false);
            }}
          />
          <div className="rounded-t-2xl bg-background p-4 text-foreground">
            <h2 className="text-lg font-semibold">Report status</h2>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {["spam", "harassment", "hate", "violence", "misinformation", "nudity", "other"].map(
                (reason) => (
                  <button
                    key={reason}
                    type="button"
                    disabled={reporting}
                    onClick={() => void submitReport(reason)}
                    className="rounded-xl border border-border px-3 py-2 text-left text-sm font-semibold capitalize"
                  >
                    {reason.replace("_", " ")}
                  </button>
                ),
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
