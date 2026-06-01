"use client";

import { Loader2, MicOff } from "lucide-react";
import { PresenceAvatar } from "@/components/presence/presence-avatar";
import { useAudioRoomStageContext } from "@/hooks/use-audio-room-stage";
import type { AudioRoomSpeaker } from "@/hooks/use-audio-room-stage";
import { useCall, useCallStateHooks, OwnCapability } from "@/lib/rtc";
import { cn } from "@/lib/utils";

type Props = {
  isHost?: boolean;
};

export function AudioRoomParticipants({ isHost = false }: Props) {
  const call = useCall();
  const stage = useAudioRoomStageContext();
  const { useParticipants, useHasPermissions, useLocalParticipant } =
    useCallStateHooks();
  const participants = useParticipants() as AudioRoomSpeaker[];
  const localParticipant = useLocalParticipant();
  const canMute = useHasPermissions(OwnCapability.MUTE_USERS);
  const canUpdate = useHasPermissions(OwnCapability.UPDATE_CALL_PERMISSIONS);
  const canModerate = isHost || canMute || canUpdate;

  const createdById = call?.state.createdBy?.id;
  const profileImages = stage?.profileImages ?? {};
  const mutingIds = stage?.mutingIds ?? new Set<string>();
  const mutedIds = stage?.mutedSpeakerIds ?? new Set<string>();

  const enriched = participants.map((p) => ({
    ...p,
    name:
      p.name ||
      (p.userId === localParticipant?.userId ? "You" : undefined) ||
      stage?.profileImages[p.userId]
        ? "Member"
        : "Guest",
    image: p.image || profileImages[p.userId] || undefined,
  }));

  if (!enriched.length) {
    return (
      <div className="flex flex-1 items-center justify-center py-12">
        <p className="text-sm text-white/50">Waiting for speakers…</p>
      </div>
    );
  }

  const sorted = [...enriched].sort((a, b) => {
    if (a.userId === createdById) return -1;
    if (b.userId === createdById) return 1;
    if (a.isSpeaking && !b.isSpeaking) return -1;
    if (!a.isSpeaking && b.isSpeaking) return 1;
    return 0;
  });

  const isPublishingAudio = (p: (typeof sorted)[0]) => Boolean(p.hasAudio);

  return (
    <div className="flex min-h-0 flex-1 flex-col px-3">
      {canModerate ? (
        <p className="mb-3 text-center text-[11px] text-white/45">
          Click a speaker to mute · long-press to remove from stage
        </p>
      ) : null}
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
        {sorted.map((item) => {
          const displayName =
            item.userId === localParticipant?.userId
              ? "You"
              : item.name || "Guest";
          const isRoomHost = item.userId === createdById;
          const isSelf = item.userId === localParticipant?.userId;
          const isMuted =
            mutedIds.has(item.userId) || !isPublishingAudio(item);
          const isMuting = mutingIds.has(item.userId);
          const showModeration = canModerate && !isSelf && !isRoomHost;

          return (
            <button
              key={item.sessionId}
              type="button"
              disabled={!showModeration || isMuting}
              onClick={
                showModeration
                  ? () =>
                      void stage?.toggleSpeakerMute(
                        item.userId,
                        displayName,
                        isMuted,
                      )
                  : undefined
              }
              onContextMenu={
                showModeration
                  ? (e) => {
                      e.preventDefault();
                      void stage?.removeSpeaker(item.userId, displayName);
                    }
                  : undefined
              }
              className="flex flex-col items-center gap-1.5 rounded-xl p-2 transition-colors hover:bg-white/5 disabled:opacity-60"
            >
              <div className="relative">
                <div
                  className={cn(
                    "rounded-full p-0.5",
                    item.isSpeaking && !isMuted && "ring-2 ring-cyan-400",
                    isRoomHost && "ring-2 ring-violet-400",
                    isMuted && "ring-2 ring-red-500/70 opacity-75",
                  )}
                >
                  <PresenceAvatar
                    userId={item.userId}
                    size={56}
                    image={item.image || undefined}
                  />
                </div>
                {isMuted ? (
                  <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/45">
                    <MicOff className="h-5 w-5 text-white" />
                  </span>
                ) : null}
                {item.isSpeaking && !isMuted ? (
                  <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-cyan-500 text-[10px] text-white">
                    ♪
                  </span>
                ) : null}
                {showModeration ? (
                  <span className="absolute -right-0.5 -top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-black/70">
                    {isMuting ? (
                      <Loader2 className="h-3 w-3 animate-spin text-white" />
                    ) : (
                      <MicOff className="h-2.5 w-2.5 text-white" />
                    )}
                  </span>
                ) : null}
              </div>
              <span className="max-w-[88px] truncate text-[11px] font-semibold text-white">
                {displayName}
              </span>
              {isRoomHost ? (
                <span className="text-[9px] font-bold uppercase text-violet-300">
                  Host
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
