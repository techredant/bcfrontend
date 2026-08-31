"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { uidMatchesClerkId } from "@/lib/agora-uid";
import {
  HOSTED_LIVE_POLL_MS,
  LIVE_EVENT,
  type SpeakRequest,
} from "@/lib/livestream-session";
import {
  denyLiveGuest,
  fetchLiveEvents,
  inviteLiveGuest,
} from "@/lib/rtc/agora-api";
import type { RtcCall } from "@/lib/rtc/rtc-call";
import type { RtcParticipant } from "@/lib/rtc/types";
import { useRtcState } from "@/lib/rtc/agora-rtc-context";
import {
  syncChatMemberProfiles,
  type ChatMemberProfile,
} from "@/lib/stream";
import { useLiveModeration } from "./use-live-moderation";

export type LiveStageGuest = RtcParticipant & {
  sessionId: string;
  isLocalParticipant?: boolean;
  isSpeaking?: boolean;
};

type Options = {
  call: RtcCall | null;
  isHost: boolean;
  hostUserId?: string;
  myUserId?: string;
  myName: string;
  myImage?: string | null;
  joined: boolean;
};

export function useLiveStage({
  call,
  isHost,
  hostUserId,
  myUserId,
  myName,
  myImage,
  joined,
}: Options) {
  const [speakRequests, setSpeakRequests] = useState<SpeakRequest[]>([]);
  const [acceptedGuestIds, setAcceptedGuestIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [stageGuestNames, setStageGuestNames] = useState<Record<string, string>>(
    {},
  );
  const [guestProfiles, setGuestProfiles] = useState<
    Record<string, ChatMemberProfile>
  >({});
  const [hostMutedGuestIds, setHostMutedGuestIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [pendingGuestInvite, setPendingGuestInvite] = useState<{
    token: string;
    uid?: number;
  } | null>(null);
  const [sessionEnded, setSessionEnded] = useState(false);

  const seenLiveEvents = useRef(new Set<string>());
  const guestEverInChannelRef = useRef(new Set<string>());
  const callRef = useRef(call);
  callRef.current = call;

  const { remoteParticipants, localParticipant, speakingUids } = useRtcState();

  const participants = useMemo(() => {
    const remote = remoteParticipants.map((p) => ({
      ...p,
      sessionId: String(p.uid),
      isLocalParticipant: false,
      isSpeaking: speakingUids.some((uid) => String(uid) === String(p.uid)),
    }));
    const local = localParticipant
      ? [
          {
            ...localParticipant,
            sessionId: "local",
            isLocalParticipant: true,
            isSpeaking: speakingUids.some(
              (uid) => String(uid) === String(localParticipant.uid),
            ),
          } satisfies LiveStageGuest,
        ]
      : [];
    return [...local, ...remote];
  }, [remoteParticipants, localParticipant, speakingUids]);

  const {
    canModerate,
    mutingIds,
    muteParticipant,
    unmuteParticipant,
    muteEveryone,
  } = useLiveModeration({ isHost, hostUserId, myUserId });

  const markGuestOnStage = useCallback((userId: string, userName?: string) => {
    if (!userId) return;
    setAcceptedGuestIds((prev) => {
      if (prev.has(userId)) return prev;
      const next = new Set(prev);
      next.add(userId);
      return next;
    });
    if (userName) {
      setStageGuestNames((prev) =>
        prev[userId] === userName ? prev : { ...prev, [userId]: userName },
      );
    }
  }, []);

  const markGuestOffStage = useCallback((userId: string) => {
    if (!userId) return;
    guestEverInChannelRef.current.delete(userId);
    setAcceptedGuestIds((prev) => {
      if (!prev.has(userId)) return prev;
      const next = new Set(prev);
      next.delete(userId);
      return next;
    });
    setStageGuestNames((prev) => {
      if (!(userId in prev)) return prev;
      const next = { ...prev };
      delete next[userId];
      return next;
    });
  }, []);

  const isHostParticipant = useCallback(
    (p: LiveStageGuest) =>
      Boolean(
        hostUserId &&
          (p.userId === hostUserId || uidMatchesClerkId(p.uid, hostUserId)),
      ),
    [hostUserId],
  );

  const primarySessionId = useMemo(() => {
    if (isHost && localParticipant) return "local";
    const hostParticipant = participants.find(
      (p) => !p.isLocalParticipant && isHostParticipant(p),
    );
    return hostParticipant?.sessionId;
  }, [isHost, localParticipant, participants, isHostParticipant]);

  const miniParticipants = useMemo(() => {
    if (!acceptedGuestIds.size) return [] as LiveStageGuest[];

    const guests: LiveStageGuest[] = [];

    for (const userId of acceptedGuestIds) {
      if (userId === hostUserId) continue;

      const fromChannel = participants.find(
        (p) =>
          p.userId === userId &&
          !isHostParticipant(p) &&
          p.sessionId !== primarySessionId,
      );
      if (fromChannel) {
        guests.push({
          ...fromChannel,
          name:
            fromChannel.name ||
            stageGuestNames[userId] ||
            guestProfiles[userId]?.name ||
            "Guest",
          image:
            fromChannel.image ||
            guestProfiles[userId]?.image ||
            (userId === myUserId ? myImage : undefined) ||
            undefined,
        });
        continue;
      }

      if (
        userId === myUserId &&
        localParticipant &&
        !isHostParticipant({
          ...localParticipant,
          sessionId: "local",
        }) &&
        "local" !== primarySessionId
      ) {
        guests.push({
          ...localParticipant,
          sessionId: "local",
          isLocalParticipant: true,
          name:
            stageGuestNames[userId] ||
            guestProfiles[userId]?.name ||
            myName,
          image:
            guestProfiles[userId]?.image ||
            myImage ||
            undefined,
        });
        continue;
      }

      guests.push({
        userId,
        uid: 0,
        sessionId: `stage-${userId}`,
        isLocalParticipant: userId === myUserId,
        isSpeaking: false,
        name: stageGuestNames[userId] || guestProfiles[userId]?.name || "Guest",
        image: guestProfiles[userId]?.image || undefined,
        hasVideo: false,
        hasAudio: false,
      });
    }

    return guests;
  }, [
    acceptedGuestIds,
    participants,
    isHostParticipant,
    primarySessionId,
    localParticipant,
    myUserId,
    hostUserId,
    stageGuestNames,
    guestProfiles,
    myImage,
    myName,
  ]);

  const isGuestOnStage = useMemo(
    () => Boolean(!isHost && myUserId && acceptedGuestIds.has(myUserId)),
    [isHost, myUserId, acceptedGuestIds],
  );

  const stageProfileImages = useMemo(() => {
    const map: Record<string, string | null | undefined> = {};
    if (myUserId && myImage) map[myUserId] = myImage;
    for (const [userId, profile] of Object.entries(guestProfiles)) {
      if (profile.image) map[userId] = profile.image;
    }
    return map;
  }, [guestProfiles, myUserId, myImage]);

  const activeSpeaker = useMemo(
    () =>
      participants.find((p) => p.isSpeaking && !p.isLocalParticipant) ??
      participants.find((p) => p.isSpeaking),
    [participants],
  );

  useEffect(() => {
    const ids = [
      ...Array.from(acceptedGuestIds),
      ...speakRequests.map((r) => r.userId),
      myUserId,
    ].filter(Boolean) as string[];
    const unique = [...new Set(ids)];
    if (!unique.length) return;

    void syncChatMemberProfiles(unique)
      .then((profiles) => {
        if (!profiles.length) return;
        setGuestProfiles((prev) => {
          const next = { ...prev };
          for (const profile of profiles) {
            next[profile.clerkId] = profile;
          }
          return next;
        });
        setStageGuestNames((prev) => {
          let changed = false;
          const next = { ...prev };
          for (const profile of profiles) {
            if (profile.name?.trim() && next[profile.clerkId] !== profile.name) {
              next[profile.clerkId] = profile.name;
              changed = true;
            }
          }
          return changed ? next : prev;
        });
      })
      .catch(() => {});
  }, [acceptedGuestIds, speakRequests, myUserId]);

  useEffect(() => {
    for (const p of participants) {
      if (acceptedGuestIds.has(p.userId)) {
        guestEverInChannelRef.current.add(p.userId);
      }
    }
  }, [participants, acceptedGuestIds]);

  useEffect(() => {
    if (!call || !acceptedGuestIds.size) return;

    for (const uid of acceptedGuestIds) {
      if (uid === hostUserId) continue;
      const inChannel = participants.some((p) => p.userId === uid);
      if (inChannel) continue;
      if (!guestEverInChannelRef.current.has(uid)) continue;

      markGuestOffStage(uid);
      if (canModerate || uid === myUserId) {
        void call
          .sendCustomEvent({
            type: LIVE_EVENT.GUEST_OFF_STAGE,
            targetUserId: uid,
            senderName: myName,
          })
          .catch(() => {});
      }
    }
  }, [
    acceptedGuestIds,
    participants,
    call,
    canModerate,
    hostUserId,
    myUserId,
    myName,
    markGuestOffStage,
  ]);

  const ingestLiveEvent = useCallback(
    (
      payload: Record<string, unknown>,
      meta: { senderId?: string; senderName?: string; dedupeKey?: string },
    ) => {
      const dedupeKey = meta.dedupeKey;
      if (dedupeKey) {
        if (seenLiveEvents.current.has(dedupeKey)) return;
        seenLiveEvents.current.add(dedupeKey);
      }

      const senderId = meta.senderId || (payload.senderId as string | undefined);
      const senderName =
        meta.senderName || (payload.senderName as string | undefined) || "Member";

      if (payload.type === LIVE_EVENT.SPEAK_REQUEST) {
        if (!canModerate || !senderId) return;
        setSpeakRequests((prev) => {
          if (prev.some((r) => r.userId === senderId)) return prev;
          return [...prev, { userId: senderId, userName: senderName }];
        });
        return;
      }

      if (payload.type === LIVE_EVENT.GUEST_ON_STAGE && senderId) {
        markGuestOnStage(senderId, senderName);
        return;
      }

      if (payload.type === LIVE_EVENT.GUEST_OFF_STAGE) {
        const uid = (payload.targetUserId as string | undefined) || senderId;
        if (uid) {
          markGuestOffStage(uid);
          if (uid === myUserId) {
            void callRef.current?.demoteToLiveViewer().catch(() => {});
          }
        }
        return;
      }

      if (payload.type === LIVE_EVENT.GUEST_MUTED) {
        const targetUserId = payload.targetUserId as string | undefined;
        if (!targetUserId) return;
        const rtc = callRef.current;
        if (!rtc) return;
        if (targetUserId === myUserId) {
          void rtc.microphone.disable();
        } else {
          void rtc.muteUser(targetUserId, "audio");
        }
        if (canModerate) {
          setHostMutedGuestIds((prev) => new Set(prev).add(targetUserId));
        }
        return;
      }

      if (payload.type === LIVE_EVENT.GUEST_UNMUTED) {
        const targetUserId = payload.targetUserId as string | undefined;
        if (!targetUserId) return;
        const rtc = callRef.current;
        if (!rtc) return;
        if (targetUserId === myUserId) {
          void rtc.microphone.enable();
        } else {
          void rtc.unmuteUser(targetUserId, "audio");
        }
        if (canModerate) {
          setHostMutedGuestIds((prev) => {
            const next = new Set(prev);
            next.delete(targetUserId);
            return next;
          });
        }
        return;
      }

      if (
        payload.type === LIVE_EVENT.SPEAK_DENIED &&
        payload.targetUserId === myUserId
      ) {
        markGuestOffStage(myUserId || "");
      }
    },
    [canModerate, markGuestOnStage, markGuestOffStage, myUserId],
  );

  useEffect(() => {
    if (!call?.id || !joined) return;

    const mapSocketLivePayload = (
      socketType: string,
      data: Record<string, unknown>,
    ) => {
      const socketToEvent: Record<string, string> = {
        "live:speak_request": LIVE_EVENT.SPEAK_REQUEST,
        "live:guest_on_stage": LIVE_EVENT.GUEST_ON_STAGE,
        "live:guest_off_stage": LIVE_EVENT.GUEST_OFF_STAGE,
        "live:guest_muted": LIVE_EVENT.GUEST_MUTED,
        "live:guest_unmuted": LIVE_EVENT.GUEST_UNMUTED,
        "live:speak_denied": LIVE_EVENT.SPEAK_DENIED,
      };

      const mappedType = socketToEvent[socketType];
      if (!mappedType) return;

      const userId = (data.userId || data.senderId) as string | undefined;
      const userName = (data.userName || data.senderName) as string | undefined;

      let dedupeKey: string | undefined;
      if (typeof data.eventId === "string") {
        dedupeKey = data.eventId;
      } else if (mappedType === LIVE_EVENT.GUEST_ON_STAGE && userId) {
        dedupeKey = `guest-on:${userId}`;
      } else if (mappedType === LIVE_EVENT.GUEST_OFF_STAGE) {
        dedupeKey = `guest-off:${userId}:${String(data.targetUserId || userId)}`;
      } else if (mappedType === LIVE_EVENT.GUEST_MUTED) {
        dedupeKey = `guest-muted:${String(data.targetUserId || userId || "")}`;
      } else if (mappedType === LIVE_EVENT.GUEST_UNMUTED) {
        dedupeKey = `guest-unmuted:${String(data.targetUserId || userId || "")}`;
      } else if (mappedType === LIVE_EVENT.SPEAK_REQUEST && userId) {
        dedupeKey = `speak-req:${userId}`;
      }

      ingestLiveEvent(
        { ...data, type: mappedType },
        { senderId: userId, senderName: userName, dedupeKey },
      );
    };

    const onGuestInvite = (payload: {
      callId?: string;
      guestUserId?: string;
      token?: string;
      uid?: number;
    }) => {
      if (isHost) return;
      if (payload.callId && payload.callId !== call.id) return;
      if (payload.guestUserId !== myUserId) return;
      if (!payload.token) return;
      setPendingGuestInvite({ token: payload.token, uid: payload.uid });
    };

    const onCustom = (rawEvent: unknown) => {
      const event = rawEvent as {
        custom?: Record<string, unknown>;
        user?: { id?: string; name?: string };
      };
      const payload = event.custom;
      if (!payload?.type) return;
      ingestLiveEvent(payload, {
        senderId: event.user?.id ?? (payload.senderId as string | undefined),
        senderName:
          event.user?.name ?? (payload.senderName as string | undefined),
        dedupeKey: `${event.user?.id || payload.senderId}:${String(payload.type)}:${String(payload.targetUserId || "")}`,
      });
    };

    const unsubCustom = call.on("custom", onCustom);

    let pollCursor = Date.now() - 15_000;

    const pollLiveEvents = async () => {
      try {
        const data = await fetchLiveEvents(call.id, pollCursor, myUserId);
        for (const ev of data.events ?? []) {
          const socketType =
            typeof ev.type === "string" ? ev.type : "live:chat";
          if (socketType === "live:speak_denied") {
            ingestLiveEvent(
              { type: LIVE_EVENT.SPEAK_DENIED, targetUserId: ev.targetUserId },
              { dedupeKey: `denied:${String(ev.targetUserId)}` },
            );
            continue;
          }
          if (socketType === "live:ended") {
            // Host closed it, an admin stopped it, or it hit the duration cap.
            call.state.endedAt = Date.now();
            setSessionEnded(true);
            continue;
          }
          if (socketType === "live:guest_invite") {
            onGuestInvite({
              callId: ev.callId as string | undefined,
              guestUserId: ev.guestUserId as string | undefined,
              token: ev.token as string | undefined,
              uid: typeof ev.uid === "number" ? ev.uid : undefined,
            });
            continue;
          }
          mapSocketLivePayload(socketType, ev);
        }
        if (typeof data.cursor === "number" && data.cursor > pollCursor) {
          pollCursor = data.cursor;
        } else if (typeof data.serverTime === "number") {
          pollCursor = Math.max(pollCursor, data.serverTime - 500);
        }
      } catch {
        /* ignore poll errors */
      }
    };

    void pollLiveEvents();
    const pollTimer = setInterval(pollLiveEvents, HOSTED_LIVE_POLL_MS);

    return () => {
      unsubCustom();
      clearInterval(pollTimer);
    };
  }, [call, call?.id, joined, isHost, myUserId, ingestLiveEvent]);

  const acceptGuestInvite = useCallback(async () => {
    if (!call || !pendingGuestInvite || !myUserId) return;
    try {
      await call.promoteAsLiveGuest(
        pendingGuestInvite.token,
        pendingGuestInvite.uid,
      );
      markGuestOnStage(myUserId, myName);
      await call.sendCustomEvent({
        type: LIVE_EVENT.GUEST_ON_STAGE,
        senderName: myName,
      });
      setPendingGuestInvite(null);
    } catch (e) {
      console.warn("[Live] guest accept error:", e);
    }
  }, [call, pendingGuestInvite, markGuestOnStage, myUserId, myName]);

  const declineGuestInvite = useCallback(async () => {
    if (!call || !pendingGuestInvite) return;
    setPendingGuestInvite(null);
    try {
      await denyLiveGuest({
        callId: call.id,
        guestUserId: myUserId,
        hostClerkId: hostUserId || undefined,
      });
      await call.sendCustomEvent({
        type: LIVE_EVENT.GUEST_OFF_STAGE,
        targetUserId: myUserId,
        senderName: myName,
      });
    } catch {
      /* ignore */
    }
  }, [call, pendingGuestInvite, myUserId, myName, hostUserId]);

  const inviteToSpeak = useCallback(
    async (userId: string, userName: string) => {
      if (!call || !canModerate) return;
      try {
        await inviteLiveGuest({
          callId: call.id,
          hostClerkId: hostUserId || myUserId,
          guestUserId: userId,
          guestName: userName,
        });
        markGuestOnStage(userId, userName);
        setSpeakRequests((prev) => prev.filter((r) => r.userId !== userId));
      } catch (e) {
        console.warn("[Live] invite to speak error:", e);
      }
    },
    [call, canModerate, hostUserId, myUserId, markGuestOnStage],
  );

  const denySpeakRequest = useCallback(
    async (userId: string, userName: string) => {
      void userName;
      if (!call || !canModerate) return;
      try {
        await denyLiveGuest({
          callId: call.id,
          guestUserId: userId,
          hostClerkId: hostUserId || myUserId,
        });
        setSpeakRequests((prev) => prev.filter((r) => r.userId !== userId));
      } catch (e) {
        console.warn("[Live] deny speak error:", e);
      }
    },
    [call, canModerate, hostUserId, myUserId],
  );

  const removeGuestFromStage = useCallback(
    async (userId: string, userName: string) => {
      void userName;
      if (!call || !canModerate || userId === hostUserId) return;
      markGuestOffStage(userId);
      setHostMutedGuestIds((prev) => {
        const next = new Set(prev);
        next.delete(userId);
        return next;
      });
      try {
        await call.sendCustomEvent({
          type: LIVE_EVENT.GUEST_OFF_STAGE,
          targetUserId: userId,
          senderName: myName,
        });
      } catch (e) {
        console.warn("[Live] remove guest error:", e);
      }
    },
    [call, canModerate, hostUserId, myName, markGuestOffStage],
  );

  const exitStage = useCallback(async () => {
    if (!call || !myUserId || isHost) return;
    try {
      await call.demoteToLiveViewer();
      markGuestOffStage(myUserId);
      await call.sendCustomEvent({
        type: LIVE_EVENT.GUEST_OFF_STAGE,
        targetUserId: myUserId,
        senderName: myName,
      });
    } catch (e) {
      console.warn("[Live] exit stage error:", e);
    }
  }, [call, myUserId, myName, isHost, markGuestOffStage]);

  const requestToSpeak = useCallback(async () => {
    if (!call || isHost) return;
    try {
      await call.sendCustomEvent({
        type: LIVE_EVENT.SPEAK_REQUEST,
        senderName: myName,
      });
    } catch (e) {
      console.warn("[Live] speak request error:", e);
    }
  }, [call, isHost, myName]);

  const toggleGuestMute = useCallback(
    async (userId: string, userName: string, currentlyMuted: boolean) => {
      if (!call || !canModerate) return;
      try {
        if (currentlyMuted) {
          await unmuteParticipant(userId);
          setHostMutedGuestIds((prev) => {
            const next = new Set(prev);
            next.delete(userId);
            return next;
          });
        } else {
          await muteParticipant(userId, userName);
          setHostMutedGuestIds((prev) => new Set(prev).add(userId));
        }
      } catch (e) {
        console.warn("[Live] toggle guest mute error:", e);
      }
    },
    [call, canModerate, muteParticipant, unmuteParticipant],
  );

  const muteAllGuests = useCallback(() => {
    if (!call || !canModerate) return;
    const guestIds = miniParticipants
      .filter((p) => !p.isLocalParticipant)
      .map((p) => p.userId);
    if (!guestIds.length) return;
    if (
      typeof window !== "undefined" &&
      !window.confirm("Mute every on-stage guest? You will stay unmuted.")
    ) {
      return;
    }
    void (async () => {
      try {
        await muteEveryone(guestIds);
        setHostMutedGuestIds(new Set(guestIds));
      } catch (e) {
        console.warn("[Live] mute all guests error:", e);
      }
    })();
  }, [call, canModerate, miniParticipants, muteEveryone]);

  return {
    speakRequests,
    acceptedGuestIds,
    canModerate,
    miniParticipants,
    stageProfileImages,
    mutedGuestIds: hostMutedGuestIds,
    mutingIds,
    activeSpeakerId: activeSpeaker?.sessionId,
    isGuestOnStage,
    sessionEnded,
    pendingGuestInvite,
    inviteToSpeak,
    denySpeakRequest,
    toggleGuestMute,
    muteAllGuests,
    removeGuestFromStage,
    requestToSpeak,
    exitStage,
    acceptGuestInvite,
    declineGuestInvite,
  };
}
