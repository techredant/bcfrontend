"use client";

import { memo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/providers/auth-provider";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useUserPresence } from "@/hooks/use-user-presence";
import { audioRoomPath } from "@/lib/active-sessions";
import { liveWatchPathForCallId } from "@/lib/market-live";
import { fetchActiveLives } from "@/lib/rtc/agora-api";
import { useActiveLiveHosts } from "@/providers/active-live-hosts-provider";
import { cn } from "@/lib/utils";

const LIVE_RED = "#FE2C55";
const AUDIO_PURPLE = "#BF5AF2";
const ONLINE_GREEN = "#22C55E";
const VERIFIED_GOLD = "#C9A227";

type PresenceAvatarProps = {
  userId?: string | null;
  size?: number;
  image?: string | null;
  fallback?: string;
  verified?: boolean;
  showLiveLabel?: boolean;
  className?: string;
  children?: React.ReactNode;
};

const PulsingLiveRing = memo(function PulsingLiveRing({
  size,
}: {
  size: number;
}) {
  const pad = 3;
  const ringSize = size + pad * 2;
  return (
    <span
      className="presence-live-ring pointer-events-none absolute rounded-full"
      style={{
        width: ringSize,
        height: ringSize,
        border: `2.5px solid ${LIVE_RED}`,
        zIndex: 1,
      }}
      aria-hidden
    />
  );
});

const PulsingAudioRing = memo(function PulsingAudioRing({
  size,
}: {
  size: number;
}) {
  const pad = 3;
  const ringSize = size + pad * 2;
  return (
    <span
      className="presence-audio-ring pointer-events-none absolute rounded-full"
      style={{
        width: ringSize,
        height: ringSize,
        border: `2.5px solid ${AUDIO_PURPLE}`,
        zIndex: 1,
      }}
      aria-hidden
    />
  );
});

const PulsingLiveDot = memo(function PulsingLiveDot() {
  return (
    <span
      className="pointer-events-none absolute bottom-0 right-0 z-[4] flex h-2.5 w-2.5 items-center justify-center"
      aria-hidden
    >
      <span className="presence-live-dot-pulse absolute h-2.5 w-2.5 rounded-full bg-[#FE2C55]" />
      <span
        className="relative h-2 w-2 rounded-full border-[1.5px] border-white bg-[#FE2C55]"
        style={{ backgroundColor: LIVE_RED }}
      />
    </span>
  );
});

const PulsingAudioDot = memo(function PulsingAudioDot() {
  return (
    <span
      className="pointer-events-none absolute bottom-0 right-0 z-[4] flex h-2.5 w-2.5 items-center justify-center"
      aria-hidden
    >
      <span className="presence-audio-dot-pulse absolute h-2.5 w-2.5 rounded-full bg-[#BF5AF2]" />
      <span
        className="relative h-2 w-2 rounded-full border-[1.5px] border-white bg-[#BF5AF2]"
        style={{ backgroundColor: AUDIO_PURPLE }}
      />
    </span>
  );
});

const OnlineDot = memo(function OnlineDot() {
  return (
    <span
      className="pointer-events-none absolute bottom-0 right-0 z-[4] h-2.5 w-2.5 rounded-full border-2 border-white"
      style={{ backgroundColor: ONLINE_GREEN }}
      aria-hidden
    />
  );
});

function stopNav(e: React.MouseEvent) {
  e.stopPropagation();
}

function PresenceBroadcastLabel({
  userId,
  className,
  kind,
}: {
  userId?: string | null;
  className?: string;
  kind: "live" | "audio";
}) {
  const router = useRouter();
  const { isLive, isInAudio } = useUserPresence(userId);
  const { getUserLiveCallId, getUserAudioCallId, refresh } = useActiveLiveHosts();

  const isActive = kind === "live" ? isLive : isInAudio;
  if (!isActive) return null;

  const color = kind === "live" ? LIVE_RED : AUDIO_PURPLE;
  const label = kind === "live" ? "LIVE" : "AUDIO";
  const callId =
    kind === "live" ? getUserLiveCallId(userId) : getUserAudioCallId(userId);
  const href = callId
    ? kind === "live"
      ? liveWatchPathForCallId(callId)
      : audioRoomPath(callId)
    : undefined;

  const labelClass = cn(
    "text-[11px] font-extrabold tracking-wide transition-opacity hover:opacity-80",
    className,
  );

  if (href) {
    return (
      <Link
        href={href}
        onClick={stopNav}
        className={cn(labelClass, "shrink-0")}
        style={{ color }}
        aria-label={kind === "live" ? "Join live stream" : "Join audio room"}
      >
        {label}
      </Link>
    );
  }

  return (
    <button
      type="button"
      className={cn(labelClass, "shrink-0")}
      style={{ color }}
      aria-label={kind === "live" ? "Join live stream" : "Join audio room"}
      onClick={(e) => {
        stopNav(e);
        e.preventDefault();
        refresh();
        void (async () => {
          let resolved = kind === "live" ? getUserLiveCallId(userId) : getUserAudioCallId(userId);
          if (!resolved && userId) {
            try {
              const variants =
                kind === "live" ? ["community", "market"] : ["audio"];
              const batches = await Promise.all(
                variants.map((v) => fetchActiveLives(v).catch(() => [])),
              );
              const match = batches.flat().find(
                (s) => String(s.hostClerkId ?? "") === String(userId),
              );
              resolved =
                typeof match?.callId === "string" ? match.callId : undefined;
            } catch {
              /* fall through */
            }
          }
          if (resolved) {
            router.push(
              kind === "live"
                ? liveWatchPathForCallId(resolved)
                : audioRoomPath(resolved),
            );
          } else {
            router.push(kind === "live" ? "/live" : "/spaces");
          }
        })();
      }}
    >
      {label}
    </button>
  );
}

export const PresenceLiveLabel = memo(function PresenceLiveLabel({
  userId,
  className,
}: {
  userId?: string | null;
  className?: string;
}) {
  return (
    <PresenceBroadcastLabel userId={userId} className={className} kind="live" />
  );
});

export const PresenceAudioLabel = memo(function PresenceAudioLabel({
  userId,
  className,
}: {
  userId?: string | null;
  className?: string;
}) {
  const { isLive } = useUserPresence(userId);
  if (isLive) return null;
  return (
    <PresenceBroadcastLabel userId={userId} className={className} kind="audio" />
  );
});

function PresenceAvatarInner({
  userId,
  size = 40,
  image,
  fallback = "?",
  verified = false,
  showLiveLabel = false,
  className,
  children,
}: PresenceAvatarProps) {
  const { userId: currentUserId } = useAuth();
  const { isLive, isInAudio, isOnline } = useUserPresence(userId);
  const showLive = isLive;
  const showAudio = !showLive && isInAudio;
  const isSelf = Boolean(
    currentUserId && userId && String(currentUserId) === String(userId),
  );
  const showOnline = !showLive && !showAudio && isOnline && !isSelf;

  const avatarContent = children ?? (
    <Avatar
      className={cn("h-full w-full", className)}
      style={{ width: size, height: size }}
    >
      {image ? <AvatarImage key={image} src={image} alt="" /> : null}
      <AvatarFallback>{fallback[0]?.toUpperCase() ?? "?"}</AvatarFallback>
    </Avatar>
  );

  return (
    <span
      className={cn("relative inline-flex items-center justify-center", className)}
      style={{ width: size, height: size }}
    >
      {showLive ? <PulsingLiveRing size={size} /> : null}
      {showAudio ? <PulsingAudioRing size={size} /> : null}

      <span
        className={cn(
          "relative z-[2] overflow-hidden rounded-full",
          !children && verified && !showLive && !showAudio && "ring-[1.5px]",
        )}
        style={{
          width: size,
          height: size,
          ...(verified && !showLive && !showAudio && !children
            ? { boxShadow: `0 0 0 1.5px ${VERIFIED_GOLD}` }
            : {}),
          ...(children ? { overflow: "visible", borderRadius: 0 } : {}),
        }}
      >
        {avatarContent}
      </span>

      {showLive ? (
        <span
          className={cn(
            "absolute z-[4]",
            showLiveLabel
              ? "bottom-[-2px] right-[-4px] flex items-center gap-1"
              : "bottom-0 right-0",
          )}
        >
          <PulsingLiveDot />
          {showLiveLabel ? (
            <span
              className="text-[11px] font-extrabold tracking-wide"
              style={{ color: LIVE_RED }}
            >
              LIVE
            </span>
          ) : null}
        </span>
      ) : null}

      {showAudio ? (
        <span
          className={cn(
            "absolute z-[4]",
            showLiveLabel
              ? "bottom-[-2px] right-[-4px] flex items-center gap-1"
              : "bottom-0 right-0",
          )}
        >
          <PulsingAudioDot />
          {showLiveLabel ? (
            <span
              className="text-[11px] font-extrabold tracking-wide"
              style={{ color: AUDIO_PURPLE }}
            >
              AUDIO
            </span>
          ) : null}
        </span>
      ) : null}

      {showOnline ? <OnlineDot /> : null}
    </span>
  );
}

export const PresenceAvatar = memo(PresenceAvatarInner);
