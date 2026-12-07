"use client";

import { useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { RotateCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";

const ASPECTS: { id: string; label: string; value: number | null }[] = [
  { id: "free", label: "Free", value: null },
  { id: "1:1", label: "1:1", value: 1 },
  { id: "4:5", label: "4:5", value: 4 / 5 },
  { id: "16:9", label: "16:9", value: 16 / 9 },
  { id: "9:16", label: "9:16", value: 9 / 16 },
];

type Props = {
  file: File | null;
  open: boolean;
  /** Width / height. When set, aspect chips are hidden. */
  lockedAspect?: number | null;
  onClose: () => void;
  onConfirm: (file: File) => void;
};

export function MediaEditorDialog({
  file,
  open,
  lockedAspect = null,
  onClose,
  onConfirm,
}: Props) {
  const isVideo = Boolean(file?.type.startsWith("video/"));
  const [url, setUrl] = useState<string | null>(null);
  const [aspect, setAspect] = useState<number | null>(lockedAspect);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [rotation, setRotation] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(0);
  const [duration, setDuration] = useState(0);
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (!file || !open) return;
    const next = URL.createObjectURL(file);
    setUrl(next);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setRotation(0);
    setAspect(lockedAspect);
    setStart(0);
    setEnd(0);
    return () => URL.revokeObjectURL(next);
  }, [file, lockedAspect, open]);

  const frameAspect = aspect ?? 1;

  const exportImage = async () => {
    const image = imageRef.current;
    if (!image || !file) return;
    const outW = 1080;
    const outH = aspect ? Math.round(outW / aspect) : Math.round(outW * (image.naturalHeight / image.naturalWidth || 1));
    const canvas = document.createElement("canvas");
    canvas.width = outW;
    canvas.height = Math.max(1, outH);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((rotation * Math.PI) / 180);
    const base = Math.max(canvas.width / image.naturalWidth, canvas.height / image.naturalHeight);
    const scale = base * zoom;
    ctx.translate(offset.x, offset.y);
    ctx.drawImage(
      image,
      (-image.naturalWidth * scale) / 2,
      (-image.naturalHeight * scale) / 2,
      image.naturalWidth * scale,
      image.naturalHeight * scale,
    );
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.92),
    );
    if (!blob) return;
    const name = file.name.replace(/\.\w+$/, "") || "photo";
    onConfirm(new File([blob], `${name}.jpg`, { type: "image/jpeg" }));
  };

  const exportVideo = async () => {
    const video = videoRef.current;
    if (!video || !file) return;
    const trimStart = Math.min(start, end || duration);
    const trimEnd = Math.max(end || duration, trimStart + 0.2);
    if (trimStart <= 0.05 && Math.abs(trimEnd - duration) < 0.2) {
      onConfirm(file);
      return;
    }
    const capture = (
      video as HTMLVideoElement & { captureStream?: () => MediaStream }
    ).captureStream;
    if (!capture || typeof MediaRecorder === "undefined") {
      onConfirm(file);
      return;
    }
    video.currentTime = trimStart;
    await new Promise<void>((resolve) => {
      const onSeek = () => {
        video.removeEventListener("seeked", onSeek);
        resolve();
      };
      video.addEventListener("seeked", onSeek);
    });
    const stream = capture.call(video);
    const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
      ? "video/webm;codecs=vp9"
      : "video/webm";
    const recorder = new MediaRecorder(stream, { mimeType: mime });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (event) => {
      if (event.data.size) chunks.push(event.data);
    };
    const done = new Promise<Blob>((resolve) => {
      recorder.onstop = () => resolve(new Blob(chunks, { type: "video/webm" }));
    });
    recorder.start();
    await video.play();
    await new Promise<void>((resolve) => {
      const tick = () => {
        if (video.currentTime >= trimEnd || video.ended) {
          video.pause();
          resolve();
          return;
        }
        requestAnimationFrame(tick);
      };
      tick();
    });
    recorder.stop();
    const blob = await done;
    const name = file.name.replace(/\.\w+$/, "") || "clip";
    onConfirm(new File([blob], `${name}.webm`, { type: "video/webm" }));
  };

  const confirm = async () => {
    if (!file) return;
    setExporting(true);
    try {
      if (isVideo) await exportVideo();
      else await exportImage();
    } finally {
      setExporting(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[70] bg-black/70" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-[70] w-[min(100%,28rem)] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border bg-card p-4 shadow-xl outline-none">
          <div className="mb-3 flex items-center justify-between">
            <Dialog.Title className="text-lg font-bold">
              {isVideo ? "Trim video" : "Crop photo"}
            </Dialog.Title>
            <button type="button" onClick={onClose} aria-label="Close">
              <X className="h-5 w-5" />
            </button>
          </div>

          {isVideo && url ? (
            <div className="space-y-3">
              <video
                ref={videoRef}
                src={url}
                className="max-h-72 w-full rounded-xl bg-black"
                controls
                onLoadedMetadata={(event) => {
                  const next = event.currentTarget.duration || 0;
                  setDuration(next);
                  setEnd(next);
                }}
              />
              <label className="block text-xs font-semibold text-muted-foreground">
                Start {start.toFixed(1)}s
                <input
                  type="range"
                  min={0}
                  max={duration || 0}
                  step={0.1}
                  value={start}
                  onChange={(event) => setStart(Number(event.target.value))}
                  className="mt-1 w-full"
                />
              </label>
              <label className="block text-xs font-semibold text-muted-foreground">
                End {(end || duration).toFixed(1)}s
                <input
                  type="range"
                  min={0}
                  max={duration || 0}
                  step={0.1}
                  value={end || duration}
                  onChange={(event) => setEnd(Number(event.target.value))}
                  className="mt-1 w-full"
                />
              </label>
            </div>
          ) : url ? (
            <div className="space-y-3">
              <div
                className="relative mx-auto overflow-hidden bg-black"
                style={{
                  width: frameAspect >= 1 ? 320 : 220,
                  height: frameAspect >= 1 ? 320 / frameAspect : 320,
                }}
                onPointerDown={(event) => {
                  drag.current = {
                    x: event.clientX,
                    y: event.clientY,
                    ox: offset.x,
                    oy: offset.y,
                  };
                  event.currentTarget.setPointerCapture(event.pointerId);
                }}
                onPointerMove={(event) => {
                  if (!drag.current) return;
                  setOffset({
                    x: drag.current.ox + (event.clientX - drag.current.x),
                    y: drag.current.oy + (event.clientY - drag.current.y),
                  });
                }}
                onPointerUp={() => {
                  drag.current = null;
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  ref={imageRef}
                  src={url}
                  alt=""
                  draggable={false}
                  className="absolute left-1/2 top-1/2 max-w-none select-none"
                  style={{
                    transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px)) rotate(${rotation}deg) scale(${zoom})`,
                  }}
                />
              </div>
              <label className="block text-xs font-semibold text-muted-foreground">
                Zoom
                <input
                  type="range"
                  min={1}
                  max={3}
                  step={0.01}
                  value={zoom}
                  onChange={(event) => setZoom(Number(event.target.value))}
                  className="mt-1 w-full"
                />
              </label>
              <div className="flex flex-wrap items-center gap-2">
                {lockedAspect == null
                  ? ASPECTS.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setAspect(item.value)}
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          aspect === item.value ? "bg-primary text-primary-foreground" : "bg-muted"
                        }`}
                      >
                        {item.label}
                      </button>
                    ))
                  : null}
                <button
                  type="button"
                  onClick={() => setRotation((value) => (value + 90) % 360)}
                  className="inline-flex items-center gap-1 rounded-full bg-muted px-3 py-1 text-xs font-semibold"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                  Rotate
                </button>
              </div>
            </div>
          ) : null}

          <div className="mt-4 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="button" disabled={exporting || !file} onClick={() => void confirm()}>
              {exporting ? "Saving…" : "Use media"}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
