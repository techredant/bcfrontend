"use client";

import { use } from "react";
import { SpaceRoom } from "@/components/spaces/space-room";

export default function SpaceRoomPage({
  params,
}: {
  params: Promise<{ roomId: string }>;
}) {
  const { roomId } = use(params);
  return <SpaceRoom roomId={roomId} />;
}
