"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Mic2, Plus } from "lucide-react";
import { useAuth } from "@clerk/nextjs";
import { useStreamVideoClient } from "@stream-io/video-react-sdk";
import { Button } from "@/components/ui/button";

export function AudioRooms() {
  const client = useStreamVideoClient();
  const { userId } = useAuth();
  const [rooms, setRooms] = useState<{ id: string; title?: string }[]>([]);

  useEffect(() => {
    if (!client) return;
    void client
      .queryCalls({
        filter_conditions: { type: "audio_room" },
        sort: [{ field: "created_at", direction: -1 }],
        limit: 20,
      })
      .then((res) => {
        setRooms(
          (res.calls ?? []).map((c) => ({
            id: c.id,
            title: (c.state as { custom?: { title?: string } })?.custom?.title,
          })),
        );
      })
      .catch(console.error);
  }, [client]);

  const createRoom = async () => {
    if (!client || !userId) return;
    const call = client.call("audio_room", `space-${userId}-${Date.now()}`);
    await call.getOrCreate({
      data: {
        custom: { title: "New Space", callMode: "audio" },
      },
    });
    window.location.href = `/spaces/${call.id}?host=true`;
  };

  return (
    <div className="p-4">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Spaces</h1>
          <p className="text-sm text-muted-foreground">
            Audio rooms via Stream Calls — synced with mobile
          </p>
        </div>
        <Button onClick={createRoom}>
          <Plus className="h-4 w-4" />
          Start space
        </Button>
      </div>

      <div className="grid gap-3">
        {rooms.map((room) => (
          <Link
            key={room.id}
            href={`/spaces/${room.id}`}
            className="flex items-center gap-4 rounded-xl border border-border p-4 transition-colors hover:bg-accent/40"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-violet-500/20">
              <Mic2 className="h-6 w-6 text-violet-400" />
            </div>
            <div>
              <p className="font-semibold">{room.title ?? room.id}</p>
              <p className="text-sm text-muted-foreground">Audio room</p>
            </div>
          </Link>
        ))}
        {rooms.length === 0 && (
          <p className="text-center text-muted-foreground py-12">
            No active spaces. Start one to gather your community.
          </p>
        )}
      </div>
    </div>
  );
}
