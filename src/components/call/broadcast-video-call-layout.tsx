"use client";

import { useCall, useCallStateHooks } from "@/lib/rtc";
import { RtcRemoteAudio, RtcVideoView } from "@/components/call/rtc-video-view";

/** WhatsApp-style 1:1 video: remote full screen, local mini window top-right. */
export function BroadcastVideoCallLayout() {
  const call = useCall();
  const { useLocalParticipant, useRemoteParticipants } = useCallStateHooks();
  const localParticipant = useLocalParticipant();
  const remoteParticipants = useRemoteParticipants();
  const remoteParticipant = remoteParticipants[0];

  const remoteUid = remoteParticipant?.uid;
  const remoteEntry =
    remoteUid != null ? call?.remoteUsers.get(remoteUid) : undefined;
  const remoteVideoTrack = remoteEntry?.video ?? null;
  const remoteAudioTracks = remoteUid != null && remoteEntry?.audio
    ? [{ audio: remoteEntry.audio }]
    : [];

  const localVideoTrack = call?.localVideoTrack ?? null;

  return (
    <div className="broadcast-video-call relative h-full min-h-0 w-full overflow-hidden bg-black">
      <RtcRemoteAudio tracks={remoteAudioTracks} />

      {!remoteParticipant && localVideoTrack ? (
        <RtcVideoView
          track={localVideoTrack}
          mirror
          className="broadcast-video-call__stage"
        />
      ) : null}

      {remoteVideoTrack ? (
        <RtcVideoView
          track={remoteVideoTrack}
          className="broadcast-video-call__stage"
        />
      ) : null}

      {localVideoTrack && remoteParticipant ? (
        <div className="broadcast-video-call__local-pip">
          <RtcVideoView track={localVideoTrack} mirror className="h-full w-full" />
        </div>
      ) : null}
    </div>
  );
}
