import type { GetOrCreateCallRequest } from "@stream-io/video-react-sdk";

export const AUDIO_ROOM_SCREENSHARE_SETTINGS = {
  screensharing: {
    enabled: true,
    access_request_enabled: false,
  },
} as const;

type AudioRoomCreateData = NonNullable<GetOrCreateCallRequest["data"]>;

export function withAudioRoomScreenShareSettings(
  data?: AudioRoomCreateData,
): AudioRoomCreateData {
  return {
    ...data,
    settings_override: {
      ...data?.settings_override,
      ...AUDIO_ROOM_SCREENSHARE_SETTINGS,
    },
  };
}

export function buildAudioRoomGetOrCreateRequest(
  data?: AudioRoomCreateData,
): GetOrCreateCallRequest {
  return { data: withAudioRoomScreenShareSettings(data) };
}
