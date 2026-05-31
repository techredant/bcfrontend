"use client";

import { useEffect, useRef } from "react";
import type {
  ICameraVideoTrack,
  IRemoteVideoTrack,
} from "agora-rtc-sdk-ng";
import { cn } from "@/lib/utils";

type VideoTrack = ICameraVideoTrack | IRemoteVideoTrack | null | undefined;

export function RtcVideoView({
  track,
  className,
  mirror = false,
}: {
  track: VideoTrack;
  className?: string;
  mirror?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!track || !el) return;

    void track.play(el, { mirror });
    return () => {
      track.stop();
    };
  }, [track, mirror]);

  return (
    <div
      ref={containerRef}
      className={cn("h-full w-full bg-black", className)}
    />
  );
}

export function RtcRemoteAudio({
  tracks,
}: {
  tracks: Array<{ audio?: { play: () => void; stop: () => void } | null }>;
}) {
  useEffect(() => {
    tracks.forEach((entry) => {
      entry.audio?.play();
    });
    return () => {
      tracks.forEach((entry) => {
        entry.audio?.stop();
      });
    };
  }, [tracks]);

  return null;
}
