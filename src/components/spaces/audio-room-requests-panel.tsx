"use client";

import { Check, Hand, Loader2, X } from "lucide-react";
import { PresenceAvatar } from "@/components/presence/presence-avatar";
import { useAudioRoomStageContext } from "@/hooks/use-audio-room-stage";
import { OwnCapability, useCallStateHooks } from "@/lib/rtc";

export function AudioRoomRequestsPanel() {
  const stage = useAudioRoomStageContext();
  const { useHasPermissions } = useCallStateHooks();
  const canModerate = useHasPermissions(OwnCapability.UPDATE_CALL_PERMISSIONS);
  const requests = stage?.speakRequests ?? [];
  const profileImages = stage?.profileImages ?? {};
  const mutingIds = stage?.mutingIds ?? new Set<string>();

  if (!canModerate || !requests.length) return null;

  return (
    <div className="mx-4 mb-3 rounded-2xl border border-white/10 bg-black/35 p-3">
      <div className="mb-2 flex items-center gap-2">
        <Hand className="h-4 w-4 text-cyan-400" />
        <span className="text-sm font-bold text-white">
          Raised hands ({requests.length})
        </span>
      </div>
      <div className="max-h-40 space-y-2 overflow-y-auto">
        {requests.map((req) => {
          const busy = mutingIds.has(req.userId);
          return (
            <div
              key={req.userId}
              className="flex items-center gap-3 rounded-xl bg-white/5 px-3 py-2"
            >
              <PresenceAvatar
                userId={req.userId}
                size={36}
                image={profileImages[req.userId] || undefined}
              />
              <span className="min-w-0 flex-1 truncate text-sm font-semibold text-white">
                {req.userName}
              </span>
              <button
                type="button"
                disabled={busy}
                aria-label="Decline"
                onClick={() => void stage?.denyRequest(req.userId, req.userName)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-red-500/90 text-white disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={busy}
                aria-label="Approve"
                onClick={() => void stage?.approveRequest(req.userId, req.userName)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-cyan-400 text-black disabled:opacity-50"
              >
                {busy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Check className="h-4 w-4" />
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
