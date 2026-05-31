export const AUDIO_ROOM_SCREENSHARE_SETTINGS = {
  screensharing: {
    enabled: true,
    access_request_enabled: false,
  },
} as const;

type AudioRoomCreateData = {
  custom?: Record<string, unknown>;
  settings_override?: Record<string, unknown>;
};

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

export function buildAudioRoomGetOrCreateRequest(data?: AudioRoomCreateData) {
  return { data: withAudioRoomScreenShareSettings(data) };
}
