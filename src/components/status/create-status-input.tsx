"use client";

import { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/providers/auth-provider";
import {
  Camera,
  ImageIcon,
  Loader2,
  Palette,
  Send,
  Type,
  X,
} from "lucide-react";
import { apiPost } from "@/lib/api";
import { uploadMediaFile } from "@/lib/media-upload";
import { useUserStore } from "@/stores/userStore";
import { TEXT_BACKGROUNDS, WA_GREEN } from "@/constants/status-theme";
import { cn } from "@/lib/utils";

type MediaItem = {
  uri: string;
  type: "image" | "video";
  file: File;
};

export function CreateStatusInput() {
  const router = useRouter();
  const { getToken } = useAuth();
  const userDetails = useUserStore((s) => s.userDetails);

  const [caption, setCaption] = useState("");
  const [bgIndex, setBgIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [showPalette, setShowPalette] = useState(false);
  const [media, setMedia] = useState<MediaItem | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [audience, setAudience] = useState<"public" | "followers">("public");

  const galleryRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);

  const hasMedia = media !== null;
  const canPost = caption.trim().length > 0 || hasMedia;
  const bgColor = hasMedia ? "#000" : TEXT_BACKGROUNDS[bgIndex];

  const attachFile = useCallback((file: File | undefined) => {
    if (!file) return;
    const type = file.type.startsWith("video/") ? "video" : "image";
    const uri = URL.createObjectURL(file);
    setMedia((prev) => {
      if (prev?.uri.startsWith("blob:")) URL.revokeObjectURL(prev.uri);
      return { uri, type, file };
    });
    setShowPalette(false);
  }, []);

  const removeMedia = useCallback(() => {
    setMedia((prev) => {
      if (prev?.uri.startsWith("blob:")) URL.revokeObjectURL(prev.uri);
      return null;
    });
  }, []);

  const handlePost = async () => {
    if (!canPost || loading || !userDetails?.clerkId) return;

    setLoading(true);
    setError(null);

    try {
      const token = await getToken();
      let uploadedMedia: string[] = [];

      if (media) {
        const url = await uploadMediaFile(media.file, {
          fileName: media.file.name,
          resourceType: media.type,
          token,
        });
        if (!url) {
          setError("Could not upload media. Please try again.");
          return;
        }
        uploadedMedia = [url];
      }

      await apiPost(
        "/api/status",
        {
          userId: userDetails.clerkId,
          lastName: userDetails.lastName,
          firstName: userDetails.firstName,
          companyName: userDetails.companyName,
          nickName: userDetails.nickName,
          image: userDetails.image,
          caption: caption.trim(),
          media: uploadedMedia,
          backgroundColor: TEXT_BACKGROUNDS[bgIndex],
          audience,
        },
        token,
      );

      removeMedia();
      setCaption("");
      router.replace("/status");
    } catch (err) {
      console.error("POST STATUS ERROR:", err);
      setError("Could not post status. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col"
      style={{ backgroundColor: bgColor }}
    >
      <div className="flex items-center justify-between px-3 pt-3">
        <button
          type="button"
          onClick={() => router.back()}
          className="flex h-11 w-11 items-center justify-center text-white"
          aria-label="Close"
        >
          <X className="h-7 w-7" />
        </button>

        <div className="flex items-center gap-1">
          {!hasMedia && (
            <button
              type="button"
              onClick={() => setShowPalette((p) => !p)}
              className="flex h-11 w-11 items-center justify-center text-white"
              aria-label="Background colors"
            >
              <Palette className="h-6 w-6" />
            </button>
          )}
          <button
            type="button"
            disabled={!canPost || loading}
            onClick={() => void handlePost()}
            className={cn(
              "flex h-11 w-11 items-center justify-center rounded-full text-white transition-opacity",
              canPost ? "opacity-100" : "opacity-40",
            )}
            style={{ backgroundColor: WA_GREEN }}
            aria-label="Post status"
          >
            {loading ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <Send className="h-5 w-5" />
            )}
          </button>
        </div>
      </div>

      {hasMedia ? (
        <div className="relative flex flex-1 items-center justify-center px-0">
          {media.type === "image" ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={media.uri}
              alt="Status preview"
              className="max-h-[65vh] w-full object-contain"
            />
          ) : (
            <video
              src={media.uri}
              className="max-h-[65vh] w-full object-contain"
              controls
              playsInline
              loop
            />
          )}
          <button
            type="button"
            onClick={removeMedia}
            className="absolute right-4 top-2 flex h-9 w-9 items-center justify-center rounded-full bg-black/50 text-white"
            aria-label="Remove media"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      ) : (
        <div className="flex flex-1 items-center justify-center px-7">
          <textarea
            value={caption}
            onChange={(e) => setCaption(e.target.value.slice(0, 700))}
            placeholder="Type a status"
            autoFocus
            rows={4}
            className="w-full resize-none border-0 bg-transparent text-center text-[31px] font-semibold leading-[42px] text-white placeholder:text-white/55 focus:outline-none focus:ring-0"
          />
        </div>
      )}

      {showPalette && !hasMedia && (
        <div className="overflow-x-auto px-4 py-3">
          <div className="flex gap-2.5">
            {TEXT_BACKGROUNDS.map((color, index) => (
              <button
                key={color}
                type="button"
                onClick={() => {
                  setBgIndex(index);
                  setShowPalette(false);
                }}
                className={cn(
                  "h-9 w-9 shrink-0 rounded-full",
                  bgIndex === index && "ring-[3px] ring-white",
                )}
                style={{ backgroundColor: color }}
                aria-label={`Background color ${index + 1}`}
              />
            ))}
          </div>
        </div>
      )}

      <div className="bg-black/35 px-4 pb-6 pt-3">
        <div className="mb-3 flex items-center justify-center gap-2 text-white">
          <span className="text-xs font-semibold uppercase tracking-wide text-white/70">
            Share with
          </span>
          {(["public", "followers"] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setAudience(option)}
              className={cn(
                "rounded-full px-3 py-1 text-xs font-bold",
                audience === option ? "bg-white text-black" : "bg-white/15",
              )}
            >
              {option === "public" ? "Public" : "Followers"}
            </button>
          ))}
        </div>
        <p className="mb-2 text-center text-[11px] text-white/70">
          {audience === "public" ? "Anyone on Broadcast" : "Only people who follow you"}
        </p>
        {error && (
          <p className="mb-2 text-center text-sm text-red-200">{error}</p>
        )}

        {hasMedia ? (
          <textarea
            value={caption}
            onChange={(e) => setCaption(e.target.value.slice(0, 700))}
            placeholder="Add a caption…"
            rows={2}
            className="w-full resize-none border-0 bg-transparent text-[15px] text-white placeholder:text-white/50 focus:outline-none focus:ring-0"
          />
        ) : (
          <div className="flex justify-around py-2">
            <button
              type="button"
              onClick={() => galleryRef.current?.click()}
              className="flex flex-col items-center gap-1.5 text-white/85"
            >
              <ImageIcon className="h-[26px] w-[26px]" />
              <span className="text-[11px]">Gallery</span>
            </button>
            <button
              type="button"
              onClick={() => cameraRef.current?.click()}
              className="flex flex-col items-center gap-1.5 text-white/85"
            >
              <Camera className="h-[26px] w-[26px]" />
              <span className="text-[11px]">Camera</span>
            </button>
            <button
              type="button"
              onClick={() => setShowPalette((p) => !p)}
              className="flex flex-col items-center gap-1.5 text-white/85"
            >
              <Type className="h-[26px] w-[26px]" />
              <span className="text-[11px]">Text</span>
            </button>
          </div>
        )}
      </div>

      <input
        ref={galleryRef}
        type="file"
        accept="image/*,video/*"
        className="hidden"
        onChange={(e) => {
          attachFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <input
        ref={cameraRef}
        type="file"
        accept="image/*,video/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          attachFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
    </div>
  );
}
