export * from "./types";
export * from "./agora-api";
export * from "./agora-signaling";
export * from "./rtc-call";
export * from "./agora-rtc-context";

export type { RtcCall as Call, AgoraRtcClient as StreamVideoClient } from "./rtc-call";
export type { CallRingPayload as CallRingEvent } from "./types";

export const CallingState = {
  IDLE: "idle",
  RINGING: "ringing",
  JOINING: "joining",
  JOINED: "joined",
  RECONNECTING: "reconnecting",
  LEFT: "left",
} as const;

export type CallingState = (typeof CallingState)[keyof typeof CallingState];

export const OwnCapability = {
  UPDATE_CALL_PERMISSIONS: "update_call_permissions",
  MUTE_USERS: "mute_users",
  SEND_AUDIO: "send_audio",
  SEND_VIDEO: "send_video",
  SCREENSHARE: "screenshare",
} as const;

export const callManager = {
  start: () => {},
  stop: () => {},
};

export { RtcSessionProvider as StreamCall, RtcSessionProvider } from "./agora-rtc-context";
