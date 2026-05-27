"use client";

const INCOMING_SRC = "/sounds/inComing.wav";
const OUTGOING_SRC = "/sounds/outgoing.wav";

type RingtoneKind = "incoming" | "outgoing";

let unlocked = false;
let incomingAudio: HTMLAudioElement | null = null;
let outgoingAudio: HTMLAudioElement | null = null;
let activeKind: RingtoneKind | null = null;
let pendingKind: RingtoneKind | null = null;

function getAudio(kind: RingtoneKind): HTMLAudioElement | null {
  if (typeof window === "undefined") return null;

  if (kind === "incoming") {
    if (!incomingAudio) {
      incomingAudio = new Audio(INCOMING_SRC);
      incomingAudio.preload = "auto";
    }
    return incomingAudio;
  }

  if (!outgoingAudio) {
    outgoingAudio = new Audio(OUTGOING_SRC);
    outgoingAudio.preload = "auto";
  }
  return outgoingAudio;
}

function pauseAudio(audio: HTMLAudioElement | null) {
  if (!audio) return;
  try {
    audio.pause();
    audio.currentTime = 0;
  } catch {
    /* ignore */
  }
}

export async function unlockCallAudio(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  if (unlocked) return true;

  const audio = getAudio("incoming");
  if (!audio) return false;

  try {
    audio.muted = true;
    await audio.play();
    audio.pause();
    audio.currentTime = 0;
    audio.muted = false;
    unlocked = true;

    if (pendingKind) {
      const kind = pendingKind;
      pendingKind = null;
      playCallRingtone(kind === "incoming");
    }

    return true;
  } catch {
    return false;
  }
}

export function registerCallAudioUnlockListeners() {
  if (typeof window === "undefined") return () => {};

  const tryUnlock = () => {
    void unlockCallAudio();
  };

  window.addEventListener("pointerdown", tryUnlock, { capture: true });
  window.addEventListener("keydown", tryUnlock, { capture: true });

  return () => {
    window.removeEventListener("pointerdown", tryUnlock, { capture: true });
    window.removeEventListener("keydown", tryUnlock, { capture: true });
  };
}

export function playCallRingtone(isIncoming: boolean) {
  if (typeof window === "undefined") return;

  const kind: RingtoneKind = isIncoming ? "incoming" : "outgoing";
  if (activeKind === kind) return;

  stopCallRingtone();

  const audio = getAudio(kind);
  if (!audio) return;

  activeKind = kind;
  audio.loop = true;
  audio.currentTime = 0;

  void audio.play().catch((err) => {
    console.warn("Failed to play call ringtone:", err);
    pendingKind = kind;
    activeKind = null;
  });
}

export function stopCallRingtone() {
  pendingKind = null;
  activeKind = null;
  pauseAudio(incomingAudio);
  pauseAudio(outgoingAudio);
}
