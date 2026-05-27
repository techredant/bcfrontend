"use client";

import Image from "next/image";
import { User } from "lucide-react";

type Props = {
  remoteName: string;
  remoteImage?: string;
  isCaller: boolean;
  isVideoCall: boolean;
  controls: React.ReactNode;
  statusText?: string;
};

export function BroadcastRingingCall({
  remoteName,
  remoteImage,
  isCaller,
  isVideoCall,
  controls,
  statusText,
}: Props) {
  const defaultStatus = isCaller
    ? isVideoCall
      ? "Video calling…"
      : "Calling…"
    : isVideoCall
      ? "Incoming video call…"
      : "Incoming call…";

  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center bg-[#0b0b0f] px-6 text-white">
      <div className="flex flex-col items-center">
        {remoteImage ? (
          <Image
            src={remoteImage}
            alt=""
            width={112}
            height={112}
            className="mb-5 h-28 w-28 rounded-full object-cover"
            unoptimized
          />
        ) : (
          <div className="mb-5 flex h-28 w-28 items-center justify-center rounded-full bg-white/10">
            <User className="h-11 w-11 text-white/90" />
          </div>
        )}
        <h2 className="max-w-xs text-center text-xl font-bold">{remoteName}</h2>
        <p className="mt-2 text-sm font-medium text-white/70">
          {statusText ?? defaultStatus}
        </p>
        <div className="mt-10 w-full max-w-sm">{controls}</div>
      </div>
    </div>
  );
}
