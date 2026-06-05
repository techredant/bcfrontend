"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useUser } from "@/providers/auth-provider";
import { Camera, ImagePlus, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { LISTING_CATEGORIES } from "@/lib/market-categories";
import { createProduct, KENYA_PHONE_RE } from "@/lib/marketplace-api";
import {
  uploadListingMediaItems,
  type ListingMediaItem,
} from "@/lib/media-upload";
import { cn } from "@/lib/utils";

export function SellFormScreen() {
  const router = useRouter();
  const { user } = useUser();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [condition, setCondition] = useState<"used" | "new">("used");
  const [media, setMedia] = useState<ListingMediaItem[]>([]);
  const [loading, setLoading] = useState(false);

  const [titleError, setTitleError] = useState("");
  const [priceError, setPriceError] = useState("");
  const [descriptionError, setDescriptionError] = useState("");
  const [categoryError, setCategoryError] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [mediaError, setMediaError] = useState("");

  const addFiles = (files: FileList | null) => {
    if (!files?.length) return;
    const next: ListingMediaItem[] = [];
    for (const file of Array.from(files)) {
      const type = file.type.startsWith("video/") ? "video" : "image";
      next.push({
        uri: URL.createObjectURL(file),
        type,
        file,
      });
    }
    setMedia((prev) => [...prev, ...next]);
    setMediaError("");
  };

  const removeMedia = (uri: string) => {
    setMedia((prev) => {
      const item = prev.find((m) => m.uri === uri);
      if (item?.uri.startsWith("blob:")) URL.revokeObjectURL(item.uri);
      return prev.filter((m) => m.uri !== uri);
    });
  };

  const handleSubmit = async () => {
    setTitleError("");
    setPriceError("");
    setDescriptionError("");
    setCategoryError("");
    setPhoneError("");
    setMediaError("");

    let hasError = false;
    if (!title.trim()) {
      setTitleError("Product name is required");
      hasError = true;
    }
    if (!price.trim()) {
      setPriceError("Price is required");
      hasError = true;
    }
    if (!KENYA_PHONE_RE.test(phoneNumber.trim())) {
      setPhoneError("Enter a valid Kenyan phone number");
      hasError = true;
    }
    if (!description.trim()) {
      setDescriptionError("Description is required");
      hasError = true;
    }
    if (!category.trim()) {
      setCategoryError("Please select a category");
      hasError = true;
    }
    if (media.length === 0) {
      setMediaError("At least one image or video is required");
      hasError = true;
    }
    if (!user?.id) {
      toast.error("Sign in required");
      return;
    }
    if (hasError) return;

    setLoading(true);
    try {
      const uploadedMedia = await uploadListingMediaItems(media);
      await createProduct({
        title: title.trim(),
        price: Number(price),
        description: description.trim(),
        category,
        media: uploadedMedia,
        userId: user.id,
        phoneNumber: phoneNumber.trim(),
        condition,
      });
      toast.success("Listing published");
      router.push("/market/seller");
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Could not create listing";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl pb-12">
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-background/95 px-4 py-3 backdrop-blur-md">
        <h1 className="text-lg font-extrabold">Sell your product</h1>
        <Link
          href="/market"
          className="rounded-full p-2 text-muted-foreground hover:bg-muted"
          aria-label="Close"
        >
          <X className="h-5 w-5" />
        </Link>
      </div>

      <form
        className="space-y-4 p-4"
        onSubmit={(e) => {
          e.preventDefault();
          void handleSubmit();
        }}
      >
        <Field label="Product name" error={titleError}>
          <input
            className={inputClass}
            placeholder="Enter product name"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </Field>

        <Field label="Price (KES)" error={priceError}>
          <input
            className={inputClass}
            placeholder="Enter price"
            inputMode="numeric"
            value={price}
            onChange={(e) => setPrice(e.target.value.replace(/[^\d.]/g, ""))}
          />
        </Field>

        <Field label="Phone number" error={phoneError}>
          <input
            className={inputClass}
            placeholder="07XX XXX XXX"
            inputMode="tel"
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
          />
        </Field>

        <Field label="Description" error={descriptionError}>
          <textarea
            className={cn(inputClass, "min-h-[100px] resize-y")}
            placeholder="Describe your product"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </Field>

        <Field label="Category" error={categoryError}>
          <select
            className={inputClass}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="">Select category</option>
            {LISTING_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </Field>

        <div>
          <p className="mb-2 text-sm font-semibold">Condition</p>
          <div className="flex gap-2">
            {(["used", "new"] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCondition(c)}
                className={cn(
                  "rounded-full px-4 py-2 text-xs font-semibold capitalize",
                  condition === c
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground",
                )}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        <Field
          label={`Photos & videos (${media.length})`}
          error={mediaError}
        >
          {media.length > 0 ? (
            <div className="flex gap-2 overflow-x-auto pb-2">
              {media.map((item) => (
                <div key={item.uri} className="relative shrink-0">
                  {item.type === "video" ? (
                    <video
                      src={item.uri}
                      className="h-28 w-28 rounded-xl object-cover"
                      muted
                    />
                  ) : (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={item.uri}
                      alt=""
                      className="h-28 w-28 rounded-xl object-cover"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => removeMedia(item.uri)}
                    className="absolute right-1 top-1 rounded-full bg-black/60 p-0.5 text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex h-36 w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border text-muted-foreground hover:bg-muted/40"
            >
              <Camera className="h-7 w-7" />
              <span className="text-sm">Upload images or videos</span>
            </button>
          )}

          <div className="mt-3 flex gap-3">
            <Button
              type="button"
              variant="outline"
              className="flex-1 gap-2"
              onClick={() => fileInputRef.current?.click()}
            >
              <ImagePlus className="h-4 w-4" />
              Gallery
            </Button>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,video/*"
            multiple
            className="hidden"
            onChange={(e) => {
              addFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </Field>

        <button
          type="submit"
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#4caf50] py-3.5 text-sm font-bold text-white transition-opacity hover:opacity-95 disabled:opacity-60"
        >
          {loading ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            "Sell product"
          )}
        </button>
      </form>
    </div>
  );
}

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-semibold">{label}</label>
      {children}
      {error ? <p className="mt-1 text-xs text-red-500">{error}</p> : null}
    </div>
  );
}

const inputClass =
  "w-full rounded-lg border border-border bg-card px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/30";
