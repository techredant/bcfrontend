"use client";

import { use } from "react";
import { useSearchParams } from "next/navigation";
import { SpaceRoom } from "@/components/spaces/space-room";

export default function SpaceRoomPage({
  params,
}: {
  params: Promise<{ roomId: string }>;
}) {
  const { roomId } = use(params);
  const searchParams = useSearchParams();
  const isHost = searchParams.get("host") === "true";

  return <SpaceRoom roomId={roomId} isHost={isHost} />;
}
