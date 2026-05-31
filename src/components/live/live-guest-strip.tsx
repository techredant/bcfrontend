"use client";

import { Loader2, Mic, MicOff, Hand, Check, X } from "lucide-react";
import { PresenceAvatar } from "@/components/presence/presence-avatar";
import type { LiveStageGuest } from "@/hooks/use-live-stage";
import type { SpeakRequest } from "@/lib/livestream-session";
import { cn } from "@/lib/utils";

const AVATAR = 56;

type Props = {
  guests: LiveStageGuest[];
  requests?: SpeakRequest[];
  activeSpeakerId?: string;
  myUserId?: string;
  canModerate?: boolean;
  mutedUserIds?: Set<string>;
  mutingUserIds?: Set<string>;
  profileImages?: Record<string, string | null | undefined>;
  onInvite?: (userId: string, userName: string) => void;
  onDecline?: (userId: string, userName: string) => void;
  onToggleMute?: (userId: string, userName: string, muted: boolean) => void;
  onMuteAll?: () => void;
  onRemoveGuest?: (userId: string, userName: string) => void;
  selfMicMuted?: boolean;
};

function PulsingSpeakRing() {
  return (
    <span
      className="pointer-events-none absolute animate-pulse rounded-full border-2 border-cyan-400"
      style={{
        width: AVATAR + 10,
        height: AVATAR + 10,
      }}
      aria-hidden
    />
  );
}

function RoundProfileAvatar({
  userId,
  imageUri,
  isSpeaking,
  isMuted,
  ringVariant = "default",
}: {
  userId: string;
  imageUri?: string | null;
  isSpeaking: boolean;
  isMuted: boolean;
  ringVariant?: "default" | "request";
}) {
  return (
    <div className="relative flex items-center justify-center">
      {isSpeaking && !isMuted ? <PulsingSpeakRing /> : null}
      <div
        className={cn(
          "relative overflow-hidden rounded-full bg-zinc-900",
          ringVariant === "request"
            ? "ring-2 ring-violet-400"
            : "ring-2 ring-white/35",
          isSpeaking && !isMuted && "ring-cyan-400",
          isMuted && "opacity-75 ring-red-500/85",
        )}
        style={{ width: AVATAR, height: AVATAR }}
      >
        <PresenceAvatar
          userId={userId}
          size={AVATAR - 4}
          image={imageUri || undefined}
        />
      </div>
    </div>
  );
}

/** On-stage guests + pending speak requests — round profile pics only, horizontal scroll. */
export function LiveGuestStrip({
  guests,
  requests = [],
  activeSpeakerId,
  myUserId,
  canModerate = false,
  mutedUserIds = new Set(),
  mutingUserIds = new Set(),
  onInvite,
  onDecline,
  onToggleMute,
  onMuteAll,
  onRemoveGuest,
  selfMicMuted = false,
  profileImages = {},
}: Props) {
  const showRequests = canModerate && requests.length > 0;
  const showGuests = guests.length > 0;
  const showMuteAll = canModerate && showGuests && typeof onMuteAll === "function";

  if (!showRequests && !showGuests && !showMuteAll) return null;

  return (
    <div className="pointer-events-none absolute left-3 right-3 top-3 z-20">
      <div className="pointer-events-auto flex gap-3 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {showMuteAll ? (
          <button
            type="button"
            onClick={onMuteAll}
            className="flex h-[64px] min-w-[52px] shrink-0 flex-col items-center justify-center gap-1 rounded-full border border-white/30 bg-black/55 px-3 text-white"
          >
            <MicOff className="h-4 w-4" />
            <span className="text-[9px] font-extrabold">Mute all</span>
          </button>
        ) : null}

        {requests.map((req) => (
          <div
            key={`req-${req.userId}`}
            className="flex w-[64px] shrink-0 flex-col items-center"
          >
            <div className="relative">
              <RoundProfileAvatar
                userId={req.userId}
                imageUri={profileImages[req.userId]}
                isSpeaking={false}
                isMuted={false}
                ringVariant="request"
              />
              <span className="absolute bottom-0 right-0 flex h-[18px] w-[18px] items-center justify-center rounded-full border border-black bg-violet-600">
                <Hand className="h-2.5 w-2.5 text-white" />
              </span>
            </div>
            <span className="mt-1 max-w-[68px] truncate text-center text-[9px] font-bold text-white drop-shadow">
              {req.userName}
            </span>
            <div className="mt-1 flex gap-1.5">
              <button
                type="button"
                aria-label="Decline request"
                onClick={() => onDecline?.(req.userId, req.userName)}
                className="flex h-[26px] w-[26px] items-center justify-center rounded-full bg-red-500/90 text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="Accept request"
                onClick={() => onInvite?.(req.userId, req.userName)}
                className="flex h-[26px] w-[26px] items-center justify-center rounded-full bg-cyan-400 text-black"
              >
                <Check className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}

        {guests.map((p) => {
          const isSpeaking =
            activeSpeakerId === p.sessionId || Boolean(p.isSpeaking);
          const isMuting = mutingUserIds.has(p.userId);
          const isSelf = Boolean(myUserId && p.userId === myUserId);
          const isMuted = isSelf ? selfMicMuted : mutedUserIds.has(p.userId);
          const showHostMute = canModerate && !isSelf;
          const guestImage = p.image || profileImages[p.userId] || undefined;

          return (
            <div
              key={p.sessionId}
              className="flex w-[64px] shrink-0 flex-col items-center"
            >
              <div className="relative flex h-[64px] w-[64px] items-center justify-center">
                <RoundProfileAvatar
                  userId={p.userId}
                  imageUri={guestImage}
                  isSpeaking={isSpeaking}
                  isMuted={isMuted}
                />
                {canModerate && !isSelf ? (
                  <button
                    type="button"
                    aria-label="Remove guest"
                    onClick={() =>
                      onRemoveGuest?.(p.userId, p.name || "Guest")
                    }
                    className="absolute -left-1 -top-1 z-[2] flex h-[22px] w-[22px] items-center justify-center rounded-full border border-black bg-red-500/95 text-white"
                  >
                    <X className="h-3 w-3" />
                  </button>
                ) : null}
                {showHostMute ? (
                  <button
                    type="button"
                    aria-label={isMuted ? "Unmute guest" : "Mute guest"}
                    disabled={isMuting}
                    onClick={() =>
                      onToggleMute?.(p.userId, p.name || "Guest", isMuted)
                    }
                    className={cn(
                      "absolute -right-0.5 -top-0.5 z-[2] flex h-6 w-6 items-center justify-center rounded-full border border-white/35 bg-black/75 text-white",
                      isMuted && "border-white/50 bg-red-500/90",
                    )}
                  >
                    {isMuting ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : isMuted ? (
                      <MicOff className="h-3 w-3" />
                    ) : (
                      <Mic className="h-3 w-3" />
                    )}
                  </button>
                ) : null}
              </div>
              <span className="mt-1 max-w-[68px] truncate text-center text-[9px] font-bold text-white drop-shadow">
                {p.name || "Guest"}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
