import type { AgoraRtcClient } from "@/lib/rtc/rtc-call";

let videoClientRef: AgoraRtcClient | null = null;

export function registerCallVideoClient(client: AgoraRtcClient | null) {
  videoClientRef = client;
}

export function getCallVideoClient() {
  return videoClientRef;
}
