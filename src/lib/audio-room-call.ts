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

export type AudioRoomCreateMeta = {
  title?: string;
  category?: string;
  level?: string;
};

const META_KEY = (roomId: string) => `audio-room-meta:${roomId}`;

export function readAudioRoomMeta(roomId: string): AudioRoomCreateMeta {
  if (typeof window === "undefined") return {};
  try {
    const raw = sessionStorage.getItem(META_KEY(roomId));
    return raw ? (JSON.parse(raw) as AudioRoomCreateMeta) : {};
  } catch {
    return {};
  }
}

export function writeAudioRoomMeta(roomId: string, meta: AudioRoomCreateMeta) {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(META_KEY(roomId), JSON.stringify(meta));
}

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
