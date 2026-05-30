"use client";

import { useEffect, useRef, useState } from "react";
import type { Call, StreamVideoClient } from "@stream-io/video-react-sdk";
import { CallingState } from "@stream-io/video-react-sdk";
import type { StreamChat } from "stream-chat";
import {
  buildCallMemberDisplayNames,
  getCallPeerInfo,
  messagingChannelCid,
  messagingChannelIdFromRoute,
  streamVideoCallId,
} from "@/lib/call-display";
import {
  buildOutgoingCallRequest,
  endStaleCallBeforeOutgoing,
  type CallMode,
} from "@/lib/call-mode";
import { joinCallWithMedia, isCallJoinInProgress } from "@/lib/call-media";
import { upsertStreamUser } from "@/lib/stream";
import { isUserBusyInAnotherCall, rejectRingingCall } from "@/lib/call-busy";
import { callDebug } from "@/lib/call-debug";
import { configureCallDefaults } from "@/lib/stream-call-lifecycle";

export type CallRemotePeer = {
  name: string;
  image?: string;
  isGroup?: boolean;
  subtitle?: string;
};

type UseCallManagerOptions = {
  videoClient: StreamVideoClient | null | undefined;
  chatClient: StreamChat | null | undefined;
  rawCallId: string;
  isCaller: boolean;
  urlCallMode: CallMode;
  userId: string | null | undefined;
  callAccepted?: boolean;
};

export function useCallManager({
  videoClient,
  chatClient,
  rawCallId,
  isCaller,
  urlCallMode,
  userId,
  callAccepted = false,
}: UseCallManagerOptions) {
  const channelId = rawCallId ? messagingChannelIdFromRoute(rawCallId) : "";
  const videoCallId = channelId ? streamVideoCallId(channelId) : "";

  const [call, setCall] = useState<Call | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [remotePeer, setRemotePeer] = useState<CallRemotePeer>({ name: "User" });
  const callRef = useRef<Call | null>(null);
  callRef.current = call;
  const chatUserId = chatClient?.userID;
  const acceptHandledRef = useRef(false);
  const calleeJoinStartedRef = useRef(false);
  const setupGenerationRef = useRef(0);
  const isVideoCall = urlCallMode === "video";

  useEffect(() => {
    if (!videoCallId || !channelId) {
      setLoading(false);
      setError("Invalid call.");
      return;
    }

    if (!videoClient || !chatUserId || !userId) {
      return;
    }

    const generation = ++setupGenerationRef.current;
    let cancelled = false;
    acceptHandledRef.current = false;
    calleeJoinStartedRef.current = false;

    const resolveCallMode = (streamCall: Call) => {
      const custom = streamCall.state?.custom as
        | { callMode?: string }
        | undefined;
      if (custom?.callMode === "audio") return "audio" as const;
      if (custom?.callMode === "video") return "video" as const;
      return urlCallMode;
    };

    const hydratePeerInfo = async () => {
      const channel = chatClient.channel("messaging", channelId);
      await channel.watch();

      const myId = chatUserId;
      const nameMap = buildCallMemberDisplayNames(channel, myId);
      const peer = getCallPeerInfo(channel, myId);

      if (!cancelled && generation === setupGenerationRef.current) {
        setRemotePeer({
          name: peer.name,
          image: peer.image,
          isGroup: peer.isGroup,
          subtitle: peer.subtitle,
        });
      }

      void Promise.all(
        Object.entries(nameMap).map(([uid, name]) =>
          uid === myId
            ? Promise.resolve()
            : upsertStreamUser({
                userId: uid,
                name,
                image: channel.state.members[uid]?.user?.image,
              }).catch(() => {}),
        ),
      );
    };

    const setup = async () => {
      setLoading(true);
      setError(null);

      try {
        if (isCaller && isUserBusyInAnotherCall(videoClient, videoCallId)) {
          if (!cancelled) setError("You are already in another call.");
          return;
        }

        if (!isCaller && isUserBusyInAnotherCall(videoClient, videoCallId)) {
          await rejectRingingCall(videoClient, videoCallId, "busy");
          if (!cancelled) setError("You are already in another call.");
          return;
        }

        if (!isCaller) {
          const streamCall = videoClient.call("default", videoCallId, {
            reuseInstance: true,
          });
          configureCallDefaults(streamCall);
          const mode = resolveCallMode(streamCall);

          if (streamCall.state.callingState === CallingState.LEFT) {
            if (!cancelled) setError("Call ended.");
            return;
          }

          if (streamCall.state.callingState === CallingState.IDLE) {
            await streamCall.get({ ring: false, video: mode === "video" });
          }

          if (!cancelled && generation === setupGenerationRef.current) {
            setCall(streamCall);
          }

          void hydratePeerInfo().catch(() => {});
          return;
        }

        await endStaleCallBeforeOutgoing(videoClient, videoCallId);

        const channel = chatClient.channel("messaging", channelId);
        const myId = chatUserId;
        const streamCall = videoClient.call("default", videoCallId, {
          reuseInstance: false,
        });
        configureCallDefaults(streamCall);
        const memberIds = new Set<string>([myId]);
        Object.values(channel.state.members).forEach((m) => {
          if (m.user_id) memberIds.add(m.user_id);
        });

        const watchPromise = hydratePeerInfo().catch((err) =>
          callDebug.warn("hydrate-peer-failed", err),
        );

        await streamCall.getOrCreate(
          buildOutgoingCallRequest(
            urlCallMode === "video",
            myId,
            Array.from(memberIds),
            messagingChannelCid(channelId),
          ),
        );

        callDebug.log("setup-complete", { videoCallId, isCaller, urlCallMode });

        if (!cancelled && generation === setupGenerationRef.current) {
          setCall(streamCall);
        }

        void watchPromise;
      } catch (err) {
        callDebug.error("setup-failed", err);
        if (!cancelled && generation === setupGenerationRef.current) {
          setError(
            err instanceof Error ? err.message : "Failed to start the call.",
          );
        }
      } finally {
        if (!cancelled && generation === setupGenerationRef.current) {
          setLoading(false);
        }
      }
    };

    void setup();

    return () => {
      cancelled = true;
    };
  }, [
    videoClient,
    chatClient,
    videoCallId,
    channelId,
    chatUserId,
    userId,
    isCaller,
    urlCallMode,
  ]);

  useEffect(() => {
    if (!call || isCaller) return;
    if (!callAccepted && call.state.callingState !== CallingState.JOINED) return;
    if (calleeJoinStartedRef.current) return;
    if (isCallJoinInProgress(call.id)) return;

    calleeJoinStartedRef.current = true;
    void joinCallWithMedia(call, isVideoCall).catch((err) =>
      callDebug.warn("callee-join-failed", err),
    );
  }, [call, isCaller, callAccepted, isVideoCall]);

  useEffect(() => {
    if (!call || !isCaller) return;

    const joinCallerMedia = async () => {
      if (acceptHandledRef.current) return;
      if (call.state.callingState === CallingState.LEFT) return;
      if (isCallJoinInProgress(call.id)) return;

      acceptHandledRef.current = true;
      try {
        await joinCallWithMedia(call, isVideoCall);
        callDebug.log("caller-joined-on-accept");
      } catch (err) {
        acceptHandledRef.current = false;
        callDebug.error("caller-join-failed", err);
      }
    };

    const onRemoteJoined = () => {
      const remoteJoined = call.state.remoteParticipants.some(
        (participant) => participant.userId !== call.currentUserId,
      );
      if (!remoteJoined && call.ringing) return;
      void joinCallerMedia();
    };

    const onAccepted = (event: { user: { id?: string } }) => {
      if (event.user?.id === call.currentUserId) return;
      void joinCallerMedia();
    };
    const onJoined = (event: { participant?: { user?: { id?: string } } }) => {
      if (event.participant?.user?.id === call.currentUserId) return;
      void joinCallerMedia();
    };

    onRemoteJoined();

    const unsubAccepted = call.on("call.accepted", onAccepted);
    const unsubJoined = call.on("call.session_participant_joined", onJoined);

    return () => {
      unsubAccepted();
      unsubJoined();
    };
  }, [call, isCaller, isVideoCall]);

  useEffect(() => {
    const onBeforeUnload = () => {
      const activeCall = callRef.current;
      if (!activeCall || activeCall.state.callingState === CallingState.LEFT) {
        return;
      }
      void (activeCall.isCreatedByMe
        ? activeCall.endCall()
        : activeCall.leave());
    };

    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, []);

  useEffect(() => {
    return () => {
      const activeCall = callRef.current;
      if (!activeCall || activeCall.state.callingState === CallingState.LEFT) {
        return;
      }

      if (
        activeCall.isCreatedByMe &&
        (activeCall.state.callingState === CallingState.RINGING ||
          activeCall.ringing)
      ) {
        void activeCall
          .leave({ reject: true, reason: "cancel" })
          .catch(() => {});
      }
    };
  }, []);

  return {
    call,
    loading,
    error,
    remotePeer,
    urlCallMode,
    videoCallId,
    channelId,
  };
}
