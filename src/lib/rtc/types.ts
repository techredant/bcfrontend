export enum RtcConnectionState {
  IDLE = "idle",
  RINGING = "ringing",
  JOINING = "joining",
  JOINED = "joined",
  RECONNECTING = "reconnecting",
  LEFT = "left",
}

export type RtcCallMode = "video" | "audio";
export type RtcChannelKind = "call" | "live" | "audio_room";

export type RtcParticipant = {
  userId: string;
  uid: number | string;
  name?: string;
  image?: string;
  hasAudio?: boolean;
  hasVideo?: boolean;
};

export type RtcCallState = {
  callingState: RtcConnectionState;
  custom: Record<string, unknown>;
  remoteParticipants: RtcParticipant[];
  localParticipant: RtcParticipant | null;
  backstage: boolean;
  endedAt: number | null;
  createdBy: { id?: string; name?: string } | null;
  settings?: { video?: { enabled?: boolean } };
  participants?: RtcParticipant[];
  speakingUids?: Array<number | string>;
  ownCapabilities?: string[];
};

export type CallRingPayload = {
  channelName: string;
  callerId: string;
  callerName?: string;
  callerImage?: string | null;
  callMode: RtcCallMode;
  channelCid?: string | null;
  memberIds?: string[];
};

export type CallRequestPayload = {
  requestId: string;
  callerId: string;
  recipientId?: string;
  callerName?: string;
  callerImage?: string | null;
  type?: RtcCallMode;
  channelName?: string;
  expiresAt?: string;
};
