"use client";

import { createContext, createElement, useContext } from "react";
import {
  useLiveStage,
  type LiveStageGuest,
} from "@/hooks/use-live-stage";
import type { RtcCall } from "@/lib/rtc/rtc-call";

export type AudioRoomSpeaker = LiveStageGuest;

type Options = {
  call: RtcCall | null;
  isHost: boolean;
  hostUserId?: string;
  myUserId?: string;
  myName: string;
  myImage?: string | null;
  joined: boolean;
};

export type AudioRoomStageValue = ReturnType<typeof useAudioRoomStage>;

const AudioRoomStageContext = createContext<AudioRoomStageValue | null>(null);

export function useAudioRoomStageContext() {
  return useContext(AudioRoomStageContext);
}

export function AudioRoomStageProvider({
  value,
  children,
}: {
  value: AudioRoomStageValue;
  children: React.ReactNode;
}) {
  return createElement(
    AudioRoomStageContext.Provider,
    { value },
    children,
  );
}

/** Audio room stage — reuses live speak-request / speaker promotion pipeline. */
export function useAudioRoomStage(opts: Options) {
  const stage = useLiveStage(opts);

  return {
    speakRequests: stage.speakRequests,
    speakerUserIds: stage.acceptedGuestIds,
    canModerate: stage.canModerate,
    speakers: stage.miniParticipants,
    profileImages: stage.stageProfileImages,
    mutedSpeakerIds: stage.mutedGuestIds,
    mutingIds: stage.mutingIds,
    activeSpeakerId: stage.activeSpeakerId,
    isSpeakerOnStage: stage.isGuestOnStage,
    pendingInvite: stage.pendingGuestInvite,
    approveRequest: stage.inviteToSpeak,
    denyRequest: stage.denySpeakRequest,
    toggleSpeakerMute: stage.toggleGuestMute,
    muteAllSpeakers: stage.muteAllGuests,
    removeSpeaker: stage.removeGuestFromStage,
    requestToSpeak: stage.requestToSpeak,
    exitStage: stage.exitStage,
    acceptInvite: stage.acceptGuestInvite,
    declineInvite: stage.declineGuestInvite,
  };
}
