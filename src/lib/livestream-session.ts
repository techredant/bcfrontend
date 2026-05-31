export const LIVE_EVENT = {
  CHAT: "live_chat",
  JOIN: "live_join_ping",
  LEAVE: "live_leave_ping",
  REACTION: "live_reaction",
  GIFT: "live_gift",
  DONATION: "live_donation",
  SPEAK_REQUEST: "speak_request",
  SPEAK_INVITE: "speak_invite",
  SPEAK_DENIED: "speak_denied",
  GUEST_ON_STAGE: "guest_on_stage",
  GUEST_OFF_STAGE: "guest_off_stage",
  GUEST_MUTED: "guest_muted",
  GUEST_UNMUTED: "guest_unmuted",
} as const;

export type SpeakRequest = {
  userId: string;
  userName: string;
};

export const HOSTED_LIVE_POLL_MS = 2500;
