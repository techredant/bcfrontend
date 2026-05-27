"use client";

import {
  ParticipantView,
  ParticipantsAudio,
  useCallStateHooks,
} from "@stream-io/video-react-sdk";

/** WhatsApp-style 1:1 video: remote full screen, local mini window top-right. */
export function BroadcastVideoCallLayout() {
  const { useLocalParticipant, useRemoteParticipants } = useCallStateHooks();
  const localParticipant = useLocalParticipant();
  const remoteParticipants = useRemoteParticipants();
  const remoteParticipant = remoteParticipants[0];

  return (
    <div className="broadcast-video-call relative h-full min-h-0 w-full overflow-hidden bg-black">
      {!remoteParticipant && localParticipant ? (
        <ParticipantView
          participant={localParticipant}
          className="broadcast-video-call__stage"
          ParticipantViewUI={null}
        />
      ) : null}

      {remoteParticipant ? (
        <>
          <ParticipantsAudio participants={remoteParticipants} />
          <ParticipantView
            participant={remoteParticipant}
            muteAudio
            className="broadcast-video-call__stage"
            ParticipantViewUI={null}
          />
        </>
      ) : null}

      {localParticipant && remoteParticipant ? (
        <div className="broadcast-video-call__local-pip">
          <ParticipantView
            participant={localParticipant}
            className="h-full w-full"
            ParticipantViewUI={null}
          />
        </div>
      ) : null}
    </div>
  );
}
