import AgoraRTC, {
  type IAgoraRTCClient,
  type ICameraVideoTrack,
  type ILocalVideoTrack,
  type IMicrophoneAudioTrack,
  type IRemoteAudioTrack,
  type IRemoteVideoTrack,
  type UID,
} from "agora-rtc-sdk-ng";
import {
  acceptCall,
  declineCall,
  emitLiveEvent,
  endCallApi,
  endLiveSession,
  fetchActiveLives,
  fetchAgoraToken,
  inviteCall,
  joinLiveViewer,
  startLiveSession,
} from "./agora-api";
import { uidMatchesClerkId } from "@/lib/agora-uid";
import {
  RtcConnectionState,
  type RtcCallState,
  type RtcChannelKind,
  type RtcParticipant,
} from "./types";

type EventHandler = (payload?: unknown) => void;

type AgoraClientMode = "rtc" | "live";

let sharedRtcClient: IAgoraRTCClient | null = null;
let sharedLiveClient: IAgoraRTCClient | null = null;

type AgoraClientSession = {
  channelId: string | null;
  joinPromise: Promise<void> | null;
  leavePromise: Promise<void> | null;
};

const agoraSessions: Record<AgoraClientMode, AgoraClientSession> = {
  rtc: { channelId: null, joinPromise: null, leavePromise: null },
  live: { channelId: null, joinPromise: null, leavePromise: null },
};

function waitForClientDisconnected(
  client: IAgoraRTCClient,
  timeoutMs = 8000,
): Promise<void> {
  if (client.connectionState === "DISCONNECTED") return Promise.resolve();

  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      client.off("connection-state-change", onChange);
      reject(new Error("Agora client disconnect timed out"));
    }, timeoutMs);

    const onChange = () => {
      if (client.connectionState === "DISCONNECTED") {
        clearTimeout(timeout);
        client.off("connection-state-change", onChange);
        resolve();
      }
    };

    client.on("connection-state-change", onChange);
    onChange();
  });
}

function getAgoraSession(mode: AgoraClientMode) {
  return agoraSessions[mode];
}

function clearAgoraSession(mode: AgoraClientMode, channelId?: string) {
  const session = getAgoraSession(mode);
  if (!channelId || session.channelId === channelId) {
    session.channelId = null;
  }
}

function isClientBusy(client: IAgoraRTCClient) {
  const state = client.connectionState;
  return (
    state === "CONNECTING" ||
    state === "CONNECTED" ||
    state === "RECONNECTING"
  );
}

export function getSharedRtcClient(mode: AgoraClientMode = "rtc") {
  return mode === "live" ? sharedLiveClient : sharedRtcClient;
}

export async function getOrCreateRtcClient(
  appId: string,
  mode: AgoraClientMode = "rtc",
) {
  void appId;
  if (mode === "live") {
    if (sharedLiveClient) return sharedLiveClient;
    sharedLiveClient = AgoraRTC.createClient({
      mode: "live",
      codec: "vp8",
    });
    return sharedLiveClient;
  }

  if (sharedRtcClient) return sharedRtcClient;
  sharedRtcClient = AgoraRTC.createClient({
    mode: "rtc",
    codec: "vp8",
  });
  return sharedRtcClient;
}

export function releaseSharedRtcClient() {
  sharedRtcClient = null;
  sharedLiveClient = null;
}

export class RtcCall {
  readonly id: string;
  readonly kind: RtcChannelKind;
  currentUserId: string;
  ringing = false;
  isCreatedByMe = false;

  state: RtcCallState = {
    callingState: RtcConnectionState.IDLE,
    custom: {},
    remoteParticipants: [],
    localParticipant: null,
    backstage: true,
    endedAt: null,
    createdBy: null,
    settings: { video: { enabled: true } },
    ownCapabilities: [] as string[],
  };

  localAudioTrack: IMicrophoneAudioTrack | null = null;
  localVideoTrack: ICameraVideoTrack | null = null;
  localScreenTrack: ILocalVideoTrack | null = null;
  remoteUsers = new Map<UID, { audio?: IRemoteAudioTrack; video?: IRemoteVideoTrack }>();

  private listeners = new Map<string, Set<EventHandler>>();
  private client: IAgoraRTCClient | null = null;
  private eventsBoundClient: IAgoraRTCClient | null = null;
  private joinTask: Promise<this> | null = null;
  private micEnabled = true;
  private cameraEnabled = true;
  private guestPublisher = false;
  private audioPublished = false;
  private screenPublished = false;
  private mutedRemoteUids = new Set<string>();
  private clerkUidMap = new Map<string, string>();

  registerClerkUid(clerkId: string, uid?: number | string) {
    if (!clerkId) return;
    this.clerkUidMap.set(clerkId, String(uid ?? clerkId));
    if (typeof uid === "number" || typeof uid === "string") {
      this.clerkUidMap.set(String(uid), clerkId);
    }
  }

  private resolveClerkIdForUid(uid: number | string): string {
    const key = String(uid);
    const mapped = this.clerkUidMap.get(key);
    if (mapped && mapped.startsWith("user_")) return mapped;
    const createdBy = this.state.createdBy?.id;
    if (createdBy && uidMatchesClerkId(uid, createdBy)) return createdBy;
    const hostFromCustom = this.state.custom?.hostUserId as string | undefined;
    if (hostFromCustom && uidMatchesClerkId(uid, hostFromCustom)) return hostFromCustom;
    const existing = this.state.remoteParticipants.find(
      (p) => String(p.uid) === key && p.userId.startsWith("user_"),
    );
    if (existing) return existing.userId;
    return mapped || key;
  }

  private findParticipantByUserId(userId: string) {
    return this.state.remoteParticipants.find(
      (p) =>
        p.userId === userId ||
        uidMatchesClerkId(p.uid, userId) ||
        String(p.uid) === userId,
    );
  }

  camera = {
    state: { status: "disabled" as "enabled" | "disabled" },
    enable: async () => {
      this.cameraEnabled = true;
      this.camera.state.status = "enabled";
      if (!this.localVideoTrack) {
        this.localVideoTrack = await AgoraRTC.createCameraVideoTrack({
          encoderConfig: { width: 1280, height: 720, frameRate: 30 },
        });
      }
      await this.localVideoTrack.setEnabled(true);
      if (this.client && this.state.callingState === RtcConnectionState.JOINED) {
        await this.client.publish([this.localVideoTrack]);
      }
      this.emitState();
    },
    disable: async () => {
      this.cameraEnabled = false;
      this.camera.state.status = "disabled";
      if (this.localVideoTrack) {
        await this.localVideoTrack.setEnabled(false);
        if (this.client) await this.client.unpublish([this.localVideoTrack]).catch(() => {});
      }
      this.emitState();
    },
  };

  microphone = {
    state: { status: "disabled" as "enabled" | "disabled" },
    enable: async () => {
      this.micEnabled = true;
      this.microphone.state.status = "enabled";
      if (!this.localAudioTrack) {
        this.localAudioTrack = await AgoraRTC.createMicrophoneAudioTrack();
      }
      await this.localAudioTrack.setEnabled(true);
      if (this.client && this.state.callingState === RtcConnectionState.JOINED) {
        if (!this.audioPublished && this.localAudioTrack) {
          await this.client.publish([this.localAudioTrack]);
          this.audioPublished = true;
        }
      }
      if (this.state.localParticipant) {
        this.state.localParticipant.hasAudio = true;
      }
      this.emitState();
    },
    disable: async () => {
      this.micEnabled = false;
      this.microphone.state.status = "disabled";
      if (this.localAudioTrack) await this.localAudioTrack.setEnabled(false);
      this.emitState();
    },
  };

  screenShare = {
    enabled: false,
    enable: async () => {
      if (!this.client) return;
      if (!this.localScreenTrack) {
        this.localScreenTrack = await AgoraRTC.createScreenVideoTrack({}, "disable");
      }
      await this.localScreenTrack.setEnabled(true);
      if (this.client && !this.screenPublished) {
        await this.client.publish([this.localScreenTrack]);
        this.screenPublished = true;
      }
      this.screenShare.enabled = true;
      this.emitState();
    },
    disable: async () => {
      if (this.localScreenTrack) {
        await this.localScreenTrack.setEnabled(false);
        if (this.client) {
          await this.client.unpublish([this.localScreenTrack]).catch(() => {});
        }
        this.localScreenTrack.close();
        this.localScreenTrack = null;
        this.screenPublished = false;
      }
      this.screenShare.enabled = false;
      this.emitState();
    },
  };

  constructor(id: string, kind: RtcChannelKind, userId: string) {
    this.id = id;
    this.kind = kind;
    this.currentUserId = userId;
  }

  on(event: string, handler: EventHandler) {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set());
    this.listeners.get(event)!.add(handler);
    return () => this.listeners.get(event)?.delete(handler);
  }

  private emit(event: string, payload?: unknown) {
    this.listeners.get(event)?.forEach((fn) => fn(payload));
  }

  private setCallingState(next: RtcConnectionState) {
    this.state.callingState = next;
    this.emitState();
  }

  private emitState() {
    this.emit("stateChanged");
  }

  async get(opts?: { ring?: boolean; video?: boolean }) {
    if (opts?.ring !== undefined) this.ringing = Boolean(opts.ring);
    if (opts?.video === false) {
      this.state.settings = { video: { enabled: false } };
    }
    this.setCallingState(RtcConnectionState.RINGING);
    return this;
  }

  async getOrCreate(opts?: {
    data?: { custom?: Record<string, unknown>; channel_cid?: string };
    ring?: boolean;
    video?: boolean;
  }) {
    if (opts?.data?.custom) this.state.custom = opts.data.custom;
    if (opts?.data?.channel_cid) this.state.custom.channel_cid = opts.data.channel_cid;
    this.isCreatedByMe = true;
    this.ringing = Boolean(opts?.ring);
    this.state.createdBy = { id: this.currentUserId };
    this.state.ownCapabilities = [
      "update_call_permissions",
      "mute_users",
      "send_audio",
      "send_video",
      "screenshare",
    ];
    this.state.settings = { video: { enabled: opts?.video !== false } };
    this.setCallingState(RtcConnectionState.RINGING);

    if (opts?.ring) {
      const members = (opts.data as { members?: Array<{ user_id: string }> })?.members;
      const memberIds = members?.map((m) => m.user_id) || [];
      try {
        await inviteCall({
          channelName: this.id,
          callerId: this.currentUserId,
          memberIds: memberIds.length ? memberIds : [this.currentUserId],
          callMode: opts?.video === false ? "audio" : "video",
          channelCid: opts?.data?.channel_cid,
        });
      } catch (err) {
        const { AgoraApiError } = await import("./agora-api");
        const { createCallRequest } = await import("@/lib/relationship-api");
        if (err instanceof AgoraApiError && err.code === "CALL_REQUEST_REQUIRED") {
          const recipient = memberIds.find((id) => id && id !== this.currentUserId);
          if (recipient) {
            await createCallRequest(
              recipient,
              opts?.video === false ? "audio" : "video",
            );
          }
          return this;
        }
        throw err;
      }
    }
    return this;
  }

  private bindClientEvents() {
    if (!this.client || this.eventsBoundClient === this.client) return;
    this.eventsBoundClient = this.client;

    this.client.on("user-published", async (user, mediaType) => {
      await this.client!.subscribe(user, mediaType);
      const entry = this.remoteUsers.get(user.uid) || {};
      if (mediaType === "video") entry.video = user.videoTrack || undefined;
      if (mediaType === "audio") entry.audio = user.audioTrack || undefined;
      this.remoteUsers.set(user.uid, entry);
      this.syncRemoteParticipants();
      this.emit("call.accepted", { user: { id: String(user.uid) } });
    });

    this.client.on("volume-indicator", (volumes) => {
      const next: Array<number | string> = [];
      for (const item of volumes) {
        if ((item.level ?? 0) > 8) next.push(item.uid);
      }
      const prev = this.state.speakingUids ?? [];
      if (prev.length === next.length && prev.every((uid, i) => uid === next[i])) {
        return;
      }
      this.state.speakingUids = next;
      this.emitState();
    });

    try {
      this.client.enableAudioVolumeIndicator();
    } catch {
      /* ignore */
    }

    this.client.on("user-unpublished", (user) => {
      this.remoteUsers.delete(user.uid);
      this.syncRemoteParticipants();
    });

    this.client.on("connection-state-change", (curState) => {
      if (curState === "RECONNECTING") {
        this.setCallingState(RtcConnectionState.RECONNECTING);
      }
      if (curState === "CONNECTED") {
        this.setCallingState(RtcConnectionState.JOINED);
      }
    });
  }

  async join(opts?: { create?: boolean; video?: boolean; role?: string }) {
    if (this.joinTask) return this.joinTask;

    if (
      this.state.callingState === RtcConnectionState.JOINED &&
      this.client?.connectionState === "CONNECTED"
    ) {
      return this;
    }

    this.joinTask = this.executeJoin(opts).finally(() => {
      this.joinTask = null;
    });
    return this.joinTask;
  }

  private async executeJoin(opts?: {
    create?: boolean;
    video?: boolean;
    role?: string;
  }) {
    const isVideo = opts?.video !== false;
    const isBroadcastKind = this.kind === "live" || this.kind === "audio_room";
    const isAudience = opts?.role === "audience" || opts?.role === "viewer";
    const agoraMode: AgoraClientMode = isBroadcastKind ? "live" : "rtc";
    const session = getAgoraSession(agoraMode);

    this.client = await getOrCreateRtcClient("", agoraMode);
    this.bindClientEvents();

    if (session.joinPromise) {
      await session.joinPromise.catch(() => {});
    }

    if (
      session.channelId === this.id &&
      isClientBusy(this.client) &&
      this.state.callingState === RtcConnectionState.JOINED
    ) {
      return this;
    }

    if (session.leavePromise) {
      await session.leavePromise.catch(() => {});
    }

    if (
      session.channelId &&
      session.channelId !== this.id &&
      isClientBusy(this.client)
    ) {
      await this.client.leave().catch(() => {});
      clearAgoraSession(agoraMode);
      await waitForClientDisconnected(this.client).catch(() => {});
    }

    const runJoin = async () => {
      this.setCallingState(RtcConnectionState.JOINING);

      if (isBroadcastKind) {
        await this.client!.setClientRole(isAudience ? "audience" : "host");
      }

      const viewerJoinPromise =
        isBroadcastKind && isAudience
          ? joinLiveViewer(this.id, this.currentUserId).catch(() => {})
          : Promise.resolve();

      const tokenRes = await fetchAgoraToken({
        channelName: this.id,
        userId: this.currentUserId,
        role: isAudience ? "subscriber" : "publisher",
        context: isBroadcastKind
          ? isAudience
            ? "liveViewer"
            : "liveHost"
          : "call",
      });

      const alreadyInChannel =
        session.channelId === this.id &&
        this.client!.connectionState === "CONNECTED";

      if (!alreadyInChannel) {
        if (this.client!.connectionState !== "DISCONNECTED") {
          await this.client!.leave().catch(() => {});
          await waitForClientDisconnected(this.client!).catch(() => {});
        }
        await this.client!.join(
          tokenRes.appId,
          this.id,
          tokenRes.token,
          tokenRes.uid,
        );
      }

      session.channelId = this.id;

      void viewerJoinPromise;

      if (!isAudience) {
        if (!this.localAudioTrack) {
          this.localAudioTrack = await AgoraRTC.createMicrophoneAudioTrack();
        }
        const tracks: Array<IMicrophoneAudioTrack | ICameraVideoTrack> = [
          this.localAudioTrack,
        ];
        if (isVideo && this.kind !== "audio_room") {
          if (!this.localVideoTrack) {
            this.localVideoTrack = await AgoraRTC.createCameraVideoTrack();
          }
          tracks.push(this.localVideoTrack);
          this.camera.state.status = "enabled";
          this.cameraEnabled = true;
        } else {
          this.camera.state.status = "disabled";
          this.cameraEnabled = false;
        }
        this.microphone.state.status = "enabled";
        this.micEnabled = true;
        if (!this.audioPublished) {
          await this.client!.publish(tracks);
          this.audioPublished = true;
        }
        if (!this.state.ownCapabilities?.includes("send_audio")) {
          this.state.ownCapabilities = [
            ...(this.state.ownCapabilities ?? []),
            "send_audio",
          ];
        }
      } else {
        this.microphone.state.status = "disabled";
        this.micEnabled = false;
        this.camera.state.status = "disabled";
        this.cameraEnabled = false;
      }

      this.setCallingState(RtcConnectionState.JOINED);
      this.state.backstage = false;
      this.state.localParticipant = {
        userId: this.currentUserId,
        uid: tokenRes.uid,
        hasAudio: !isAudience,
        hasVideo: isVideo && !isAudience && this.kind !== "audio_room",
      };
      this.registerClerkUid(this.currentUserId, tokenRes.uid);
    };

    session.joinPromise = runJoin();
    try {
      await session.joinPromise;
      return this;
    } catch (err) {
      if (session.channelId === this.id) {
        clearAgoraSession(agoraMode, this.id);
      }
      throw err;
    } finally {
      session.joinPromise = null;
    }
  }

  private syncRemoteParticipants() {
    this.state.remoteParticipants = Array.from(this.remoteUsers.entries()).map(
      ([uid, tracks]) => {
        const clerkId = this.resolveClerkIdForUid(uid);
        return {
          userId: clerkId,
          uid,
          hasAudio: Boolean(tracks.audio),
          hasVideo: Boolean(tracks.video),
        } satisfies RtcParticipant;
      },
    );
    this.emitState();
  }

  async goLive(opts?: {
    variant?: "community" | "market" | "audio";
    roomTitle?: string;
    level?: string;
    custom?: Record<string, unknown>;
  }) {
    if (this.kind === "live" || this.kind === "audio_room") {
      const custom = { ...this.state.custom, ...opts?.custom };
      await startLiveSession({
        callId: this.id,
        hostClerkId: this.currentUserId,
        variant:
          opts?.variant ??
          (this.kind === "audio_room"
            ? "audio"
            : custom.streamKind === "market"
              ? "market"
              : "community"),
        roomTitle:
          opts?.roomTitle ??
          (typeof custom.title === "string" ? custom.title : undefined),
        level: opts?.level ?? (typeof custom.level === "string" ? custom.level : undefined),
        custom,
      }).catch(() => {});
      this.state.custom = custom;
    }
    this.state.backstage = false;
    this.emitState();
  }

  async endCall() {
    if (this.kind === "live" || this.kind === "audio_room") {
      await endLiveSession(this.id, this.currentUserId).catch(() => {});
    }
    await this.leave();
  }

  async delete() {}

  async leave(opts?: {
    reject?: boolean;
    reason?: string;
    /** Leave Agora only — keep live/audio session active (host navigates away). */
    disconnectOnly?: boolean;
  }) {
    const isBroadcast = this.kind === "live" || this.kind === "audio_room";

    if (!opts?.disconnectOnly) {
      this.setCallingState(RtcConnectionState.LEFT);
      this.state.endedAt = Date.now();

      if (opts?.reject && this.currentUserId) {
        const reason = opts.reason === "cancel" ? "cancel" : "decline";
        await declineCall(this.id, this.currentUserId, reason).catch(() => {});
      } else if (!isBroadcast) {
        await endCallApi(this.id, this.currentUserId).catch(() => {});
      }
    } else {
      this.setCallingState(RtcConnectionState.IDLE);
    }

    this.localAudioTrack?.close();
    this.localVideoTrack?.close();
    this.localScreenTrack?.close();
    this.localAudioTrack = null;
    this.localVideoTrack = null;
    this.localScreenTrack = null;
    this.audioPublished = false;
    this.screenPublished = false;
    const agoraMode: AgoraClientMode =
      this.kind === "live" || this.kind === "audio_room" ? "live" : "rtc";
    const session = getAgoraSession(agoraMode);
    const client = this.client;

    const runLeave = async () => {
      await client?.leave().catch(() => {});
      clearAgoraSession(agoraMode, this.id);
    };

    const leaveTask = runLeave();
    session.leavePromise = leaveTask;
    try {
      await leaveTask;
    } finally {
      if (session.leavePromise === leaveTask) {
        session.leavePromise = null;
      }
    }

    this.eventsBoundClient = null;
    this.joinTask = null;
    this.emitState();
    return this;
  }

  async sendCustomEvent(event: { type: string; [key: string]: unknown }) {
    const typeMap: Record<string, string> = {
      live_chat: "live:chat",
      live_reaction: "live:reaction",
      live_join_ping: "live:join_ping",
      live_leave_ping: "live:leave_ping",
      speak_request: "live:speak_request",
      speak_invite: "live:guest_invite",
      speak_denied: "live:speak_denied",
      live_gift: "live:gift",
      live_donation: "live:donation",
      guest_on_stage: "live:guest_on_stage",
      guest_off_stage: "live:guest_off_stage",
      guest_muted: "live:guest_muted",
      guest_unmuted: "live:guest_unmuted",
    };
    const socketType = typeMap[event.type] || event.type;
    const enriched = {
      ...event,
      senderId: this.currentUserId,
      senderName:
        typeof event.senderName === "string" ? event.senderName : undefined,
    };
    if (socketType !== "live:guest_invite") {
      await emitLiveEvent(this.id, socketType, enriched);
    }
    this.emit("custom", {
      custom: enriched,
      user: { id: this.currentUserId },
    });
    return this;
  }

  async muteUser(userId: string, type: "audio" | "video" = "audio") {
    if (type === "video") return false;
    const participant = this.findParticipantByUserId(userId);
    if (!participant) return false;
    const entry = this.remoteUsers.get(participant.uid);
    if (entry?.audio) {
      entry.audio.setVolume(0);
      this.mutedRemoteUids.add(String(participant.uid));
    }
    this.emitState();
    return true;
  }

  async unmuteUser(userId: string, type: "audio" | "video" = "audio") {
    if (type === "video") return false;
    const participant = this.findParticipantByUserId(userId);
    if (!participant) return false;
    const entry = this.remoteUsers.get(participant.uid);
    if (entry?.audio) {
      entry.audio.setVolume(100);
      this.mutedRemoteUids.delete(String(participant.uid));
    }
    this.emitState();
    return true;
  }

  isUserMuted(userId: string): boolean {
    const participant = this.findParticipantByUserId(userId);
    return participant ? this.mutedRemoteUids.has(String(participant.uid)) : false;
  }

  async requestPermissions(opts: { permissions: string[] }) {
    void opts;
    await this.sendCustomEvent({
      type: "speak_request",
      userId: this.currentUserId,
    });
    return this;
  }

  async muteOthers(type: "audio" | "video" = "audio") {
    void type;
    for (const p of this.state.remoteParticipants) {
      await this.muteUser(p.userId, "audio");
    }
  }

  async promoteAsLiveGuest(token?: string, uid?: number) {
    if (
      !this.client ||
      (this.kind !== "live" && this.kind !== "audio_room")
    ) {
      return this;
    }
    this.guestPublisher = true;

    if (token) {
      await this.client.renewToken(token);
    }

    await this.client.setClientRole("host");

    if (!this.localAudioTrack) {
      this.localAudioTrack = await AgoraRTC.createMicrophoneAudioTrack();
    }
    await this.localAudioTrack.setEnabled(true);
    await this.client.publish([this.localAudioTrack]);
    this.audioPublished = true;

    this.microphone.state.status = "enabled";
    this.micEnabled = true;
    this.camera.state.status = "disabled";
    this.cameraEnabled = false;

    if (this.state.localParticipant) {
      this.state.localParticipant.hasAudio = true;
      this.state.localParticipant.hasVideo = false;
      if (typeof uid === "number") this.state.localParticipant.uid = uid;
    } else {
      this.state.localParticipant = {
        userId: this.currentUserId,
        uid: uid ?? 0,
        hasAudio: true,
        hasVideo: false,
      };
    }
    if (typeof uid === "number") {
      this.registerClerkUid(this.currentUserId, uid);
    }
    this.state.ownCapabilities = [
      ...new Set([...(this.state.ownCapabilities ?? []), "send_audio"]),
    ];
    this.emitState();
    return this;
  }

  async promoteAsSpeaker(token?: string, uid?: number) {
    return this.promoteAsLiveGuest(token, uid);
  }

  async demoteToLiveViewer() {
    if (
      !this.client ||
      (this.kind !== "live" && this.kind !== "audio_room")
    ) {
      return this;
    }
    this.guestPublisher = false;

    if (this.localAudioTrack) {
      await this.client.unpublish([this.localAudioTrack]).catch(() => {});
      await this.localAudioTrack.setEnabled(false);
      this.audioPublished = false;
    }
    await this.client.setClientRole("audience");

    this.microphone.state.status = "disabled";
    this.micEnabled = false;

    if (this.state.localParticipant) {
      this.state.localParticipant.hasAudio = false;
      this.state.localParticipant.hasVideo = false;
    }
    this.state.ownCapabilities = (this.state.ownCapabilities ?? []).filter(
      (c) => c !== "send_audio",
    );
    this.emitState();
    return this;
  }

  async demoteToListener() {
    return this.demoteToLiveViewer();
  }

  async grantPermissions(userId: string, caps?: string[]) {
    if (userId === this.currentUserId && caps?.length) {
      this.state.ownCapabilities = [
        ...new Set([...(this.state.ownCapabilities ?? []), ...caps]),
      ];
      this.emitState();
    }
    return this;
  }

  async revokePermissions(userId: string, caps?: string[]) {
    if (userId === this.currentUserId && caps?.length) {
      const remove = new Set(caps);
      this.state.ownCapabilities = (this.state.ownCapabilities ?? []).filter(
        (c) => !remove.has(c),
      );
      if (remove.has("send_audio")) {
        await this.microphone.disable();
        if (this.kind === "live" || this.kind === "audio_room") {
          await this.demoteToListener();
        }
      }
      this.emitState();
    }
    return this;
  }
  async removeFromLive() {}

  setPreferredIncomingVideoResolution() {}
  setIncomingVideoEnabled() {}
}

function mapQueryType(type?: string): RtcChannelKind | "live" | "audio_room" | undefined {
  if (type === "livestream") return "live";
  if (type === "audio_room") return "audio_room";
  if (type === "default") return "call";
  return undefined;
}

function isAudioSessionRecord(session: Record<string, unknown>): boolean {
  const callId = String(session.callId ?? "");
  const variant = typeof session.variant === "string" ? session.variant : "";
  if (variant === "audio") return true;
  if (callId.startsWith("audio_")) return true;
  const custom =
    typeof session.custom === "object" && session.custom
      ? (session.custom as Record<string, unknown>)
      : {};
  if (custom.callMode === "audio") return true;
  return false;
}

async function fetchSessionsForQueryType(
  mapped: ReturnType<typeof mapQueryType>,
): Promise<Array<Record<string, unknown>>> {
  if (mapped === "audio_room") {
    return fetchActiveLives("audio");
  }
  if (mapped === "live") {
    const [community, market] = await Promise.all([
      fetchActiveLives("community").catch(() => []),
      fetchActiveLives("market").catch(() => []),
    ]);
    return [...community, ...market].filter((s) => !isAudioSessionRecord(s));
  }
  return fetchActiveLives();
}

function hydrateCallFromSession(
  call: RtcCall,
  session: Record<string, unknown>,
) {
  const viewers = Number(session.joinedCount ?? session.viewerCount);
  const joinedCount = Number.isFinite(viewers) ? viewers : 0;
  const custom = {
    ...(typeof session.custom === "object" && session.custom
      ? (session.custom as Record<string, unknown>)
      : {}),
    title:
      typeof session.roomTitle === "string"
        ? session.roomTitle
        : typeof session.title === "string"
          ? session.title
          : undefined,
    level: typeof session.level === "string" ? session.level : undefined,
    hostUserId:
      typeof session.hostClerkId === "string" ? session.hostClerkId : undefined,
    streamKind:
      typeof session.variant === "string" ? session.variant : undefined,
    joinedCount,
    endsAt: session.endsAt
      ? new Date(String(session.endsAt)).getTime()
      : undefined,
  };
  call.state.custom = custom;
  call.state.backstage = false;
  call.state.callingState = RtcConnectionState.JOINED;
  call.state.createdBy = {
    id: typeof session.hostClerkId === "string" ? session.hostClerkId : undefined,
    name: typeof session.hostName === "string" ? session.hostName : undefined,
  };
  call.state.remoteParticipants = [];
  if (joinedCount > 0) {
    call.state.remoteParticipants = Array.from({ length: joinedCount }, (_, i) => ({
      userId: `viewer-${i}`,
      uid: i + 1,
    }));
  }
  const startedAt = session.startedAt
    ? new Date(String(session.startedAt)).getTime()
    : Date.now();
  call.state.endedAt = null;
  call.state.participants = call.state.remoteParticipants;
  (call.state as { createdAt?: number; updatedAt?: number }).createdAt = startedAt;
  (call.state as { updatedAt?: number }).updatedAt = startedAt;
}

export class AgoraRtcClient {
  userId: string;
  state = { calls: [] as RtcCall[] };

  constructor(userId: string) {
    this.userId = userId;
  }

  call(
    kind: RtcChannelKind | "default" | "livestream" | "audio_room",
    id: string,
    opts?: { reuseInstance?: boolean },
  ) {
    void opts;
    const mapped: RtcChannelKind =
      kind === "default"
        ? "call"
        : kind === "livestream"
          ? "live"
          : kind === "audio_room"
            ? "audio_room"
            : kind;
    const existing = this.state.calls.find((c) => c.id === id);
    if (existing) return existing;
    const call = new RtcCall(id, mapped, this.userId);
    this.state.calls.push(call);
    return call;
  }

  async queryCalls(opts?: {
    filter_conditions?: { type?: string };
    sort?: unknown[];
    limit?: number;
  }) {
    const type = opts?.filter_conditions?.type;
    const mapped = mapQueryType(type);

    const sessions = await fetchSessionsForQueryType(mapped);
    const limit = opts?.limit ?? 50;
    const filtered =
      mapped === "audio_room"
        ? sessions.filter(isAudioSessionRecord)
        : mapped === "live"
          ? sessions.filter((s) => !isAudioSessionRecord(s))
          : sessions;

    const calls = filtered.slice(0, limit).map((session) => {
      const callId = String(session.callId);
      const kind =
        mapped === "audio_room"
          ? "audio_room"
          : mapped === "live"
            ? "livestream"
            : session.variant === "audio"
              ? "audio_room"
              : "livestream";
      const call = this.call(kind as "livestream" | "audio_room", callId, {
        reuseInstance: true,
      });
      hydrateCallFromSession(call, session);
      return call;
    });
    return { calls };
  }

  on() {
    return () => {};
  }

  async disconnectUser() {
    releaseSharedRtcClient();
    this.state.calls = [];
  }
}

let activeCall: RtcCall | null = null;
export function setActiveRtcCall(call: RtcCall | null) {
  activeCall = call;
}
export function getActiveRtcCall() {
  return activeCall;
}
export function isUserBusyInRtcCall(exclude?: string) {
  if (!activeCall) return false;
  if (exclude && activeCall.id === exclude) return false;
  const st = activeCall.state.callingState;
  return st === RtcConnectionState.JOINED || st === RtcConnectionState.JOINING || st === RtcConnectionState.RINGING;
}

export async function acceptCallSession(channelName: string, userId: string) {
  await acceptCall(channelName, userId);
}
