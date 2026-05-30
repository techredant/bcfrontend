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
  /** True when callee accepted via overlay or in-call accept button. */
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
          const mode = resolveCallMode(streamCall);

          if (streamCall.state.callingState === CallingState.LEFT) {
            if (!cancelled) setError("Call ended.");
            return;
          }

          const alreadyConnecting =
            callAccepted ||
            streamCall.state.callingState === CallingState.JOINING ||
            streamCall.state.callingState === CallingState.JOINED ||
            isCallJoinInProgress(videoCallId);

          if (alreadyConnecting) {
            if (!cancelled && generation === setupGenerationRef.current) {
              setCall(streamCall);
            }
            void hydratePeerInfo().catch(() => {});
            if (streamCall.state.callingState !== CallingState.JOINED) {
              void joinCallWithMedia(streamCall, mode === "video").catch((err) =>
                callDebug.warn("callee-join-failed", err),
              );
            } else {
              void joinCallWithMedia(streamCall, mode === "video").catch((err) =>
                callDebug.warn("callee-resync-failed", err),
              );
            }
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
    callAccepted,
  ]);

  useEffect(() => {
    if (!call || !isCaller) return;

    const joinCaller = async () => {
      if (acceptHandledRef.current) return;
      if (call.state.callingState === CallingState.LEFT) return;
      if (call.state.callingState === CallingState.JOINING) return;
      if (isCallJoinInProgress(call.id)) return;

      const shouldJoin =
        call.state.callingState === CallingState.JOINED ||
        !call.ringing ||
        call.state.remoteParticipants.length > 0;

      if (!shouldJoin) return;

      acceptHandledRef.current = true;
      try {
        await joinCallWithMedia(call, isVideoCall);
        callDebug.log("caller-joined-on-accept");
      } catch (err) {
        acceptHandledRef.current = false;
        callDebug.error("caller-join-failed", err);
      }
    };

    const onAccepted = (event: { user: { id?: string } }) => {
      if (event.user?.id === call.currentUserId) return;
      void joinCaller();
    };
    const onJoined = (event: { participant?: { user?: { id?: string } } }) => {
      if (event.participant?.user?.id === call.currentUserId) return;
      void joinCaller();
    };

    void joinCaller();

    const unsubAccepted = call.on("call.accepted", onAccepted);
    const unsubJoined = call.on("call.session_participant_joined", onJoined);

    return () => {
      unsubAccepted();
      unsubJoined();
    };
  }, [call, isCaller, isVideoCall]);

  useEffect(() => {
    const onOffline = () => callDebug.warn("network-offline");
    const onOnline = () => {
      const activeCall = callRef.current;
      if (!activeCall || activeCall.state.callingState !== CallingState.JOINED) {
        return;
      }
      void joinCallWithMedia(activeCall, isVideoCall).catch((err) =>
        callDebug.warn("reconnect-media-failed", err),
      );
    };

    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    return () => {
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
    };
  }, [isVideoCall]);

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

      // Only cancel outgoing rings when the caller leaves the screen.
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
