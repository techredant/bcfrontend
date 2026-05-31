"use client";

import { useCallback, useState } from "react";
import { LIVE_EVENT } from "@/lib/livestream-session";
import { OwnCapability, useCall } from "@/lib/rtc";

type Options = {
  isHost: boolean;
  hostUserId?: string;
  myUserId?: string;
};

export function useLiveModeration({ isHost, hostUserId, myUserId }: Options) {
  const call = useCall();
  const [mutingIds, setMutingIds] = useState<Set<string>>(new Set());

  const canModerate = isHost;

  const withMuting = useCallback(
    async (userId: string, fn: () => Promise<void>) => {
      setMutingIds((prev) => new Set(prev).add(userId));
      try {
        await fn();
      } finally {
        setMutingIds((prev) => {
          const next = new Set(prev);
          next.delete(userId);
          return next;
        });
      }
    },
    [],
  );

  const muteParticipant = useCallback(
    async (userId: string, displayName: string) => {
      void displayName;
      if (!call || !canModerate || userId === hostUserId) return;
      await withMuting(userId, async () => {
        await call.muteUser(userId, "audio");
        await call.sendCustomEvent({
          type: LIVE_EVENT.GUEST_MUTED,
          targetUserId: userId,
        });
        await call.revokePermissions(userId, [OwnCapability.SEND_AUDIO]);
      });
    },
    [call, canModerate, hostUserId, withMuting],
  );

  const unmuteParticipant = useCallback(
    async (userId: string) => {
      if (!call || !canModerate || userId === hostUserId) return;
      await withMuting(userId, async () => {
        await call.unmuteUser(userId, "audio");
        await call.sendCustomEvent({
          type: LIVE_EVENT.GUEST_UNMUTED,
          targetUserId: userId,
        });
        await call.grantPermissions(userId, [OwnCapability.SEND_AUDIO]);
      });
    },
    [call, canModerate, hostUserId, withMuting],
  );

  const removeFromLive = useCallback(
    async (userId: string, displayName: string) => {
      void displayName;
      if (!call || !canModerate || userId === hostUserId) return;
      await withMuting(userId, async () => {
        await call.muteUser(userId, "audio");
        await call.revokePermissions(userId, [
          OwnCapability.SEND_AUDIO,
          OwnCapability.SEND_VIDEO,
        ]);
        await call.sendCustomEvent({
          type: LIVE_EVENT.SPEAK_DENIED,
          targetUserId: userId,
        });
        await call.sendCustomEvent({
          type: LIVE_EVENT.GUEST_MUTED,
          targetUserId: userId,
        });
      });
    },
    [call, canModerate, hostUserId, withMuting],
  );

  const muteEveryone = useCallback(
    async (guestUserIds: string[]) => {
      if (!call || !canModerate) return;
      for (const userId of guestUserIds) {
        if (!userId || userId === hostUserId) continue;
        await call.muteUser(userId, "audio");
        await call.sendCustomEvent({
          type: LIVE_EVENT.GUEST_MUTED,
          targetUserId: userId,
        });
      }
    },
    [call, canModerate, hostUserId],
  );

  const handleMuteAllEvent = useCallback(async () => {
    if (!call || isHost || myUserId === hostUserId) return;
    try {
      await call.microphone.disable();
    } catch {
      /* ignore */
    }
  }, [call, hostUserId, isHost, myUserId]);

  return {
    canModerate,
    mutingIds,
    muteParticipant,
    unmuteParticipant,
    removeFromLive,
    muteEveryone,
    handleMuteAllEvent,
  };
}
