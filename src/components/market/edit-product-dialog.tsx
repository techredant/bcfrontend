"use client";

import { useEffect, useRef, useState } from "react";
import { useUser } from "@/providers/auth-provider";
import * as Dialog from "@radix-ui/react-dialog";
import { ImagePlus, Loader2, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { LISTING_CATEGORIES } from "@/lib/market-categories";
import {
  deleteProduct,
  KENYA_PHONE_RE,
  updateProduct,
} from "@/lib/marketplace-api";
import {
  uploadListingMediaItems,
  type ListingMediaItem,
} from "@/lib/media-upload";
import {
  isListingOwner,
  resolveProductMediaUrl,
} from "@/lib/marketplace-utils";
import type { MarketplaceProduct } from "@/types/marketplace";
import { cn } from "@/lib/utils";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product: MarketplaceProduct;
  onUpdated?: () => void;
  onDeleted?: () => void;
};

export function EditProductDialog({
  open,
  onOpenChange,
  product,
  onUpdated,
  onDeleted,
}: Props) {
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
  const [deleting, setDeleting] = useState(false);

  const isOwner = isListingOwner(product, user?.id);

  useEffect(() => {
    if (!open) return;
    if (!isOwner) {
      toast.error("Only the listing owner can edit this product");
      onOpenChange(false);
    }
  }, [open, isOwner, onOpenChange]);

  useEffect(() => {
    if (!open || !product || !isOwner) return;
    setTitle(product.title || "");
    setPrice(String(product.price ?? ""));
    setDescription(product.description || "");
    setCategory(product.category || "");
    setPhoneNumber(String(product.phoneNumber ?? ""));
    setCondition(product.condition === "new" ? "new" : "used");
    setMedia(
      (product.media ?? []).map((uri) => ({
        uri: resolveProductMediaUrl(uri),
        type: /\.(mp4|mov|webm)$/i.test(uri) ? "video" : "image",
      })),
    );
  }, [open, product, isOwner]);

  const addFiles = (files: FileList | null) => {
    if (!files?.length) return;
    const next: ListingMediaItem[] = [];
    for (const file of Array.from(files)) {
      next.push({
        uri: URL.createObjectURL(file),
        type: file.type.startsWith("video/") ? "video" : "image",
        file,
      });
    }
    setMedia((prev) => [...prev, ...next]);
  };

  const removeMedia = (uri: string) => {
    setMedia((prev) => {
      const item = prev.find((m) => m.uri === uri);
      if (item?.uri.startsWith("blob:")) URL.revokeObjectURL(item.uri);
      return prev.filter((m) => m.uri !== uri);
    });
  };

  const handleSave = async () => {
    if (!user?.id || !isOwner) {
      toast.error("Only the listing owner can edit this product");
      return;
    }
    if (!title.trim() || !price || !description.trim() || !category) {
      toast.error("Fill in all required fields");
      return;
    }
    if (!KENYA_PHONE_RE.test(phoneNumber.trim())) {
      toast.error("Enter a valid phone number");
      return;
    }
    if (media.length === 0) {
      toast.error("Add at least one photo or video");
      return;
    }

    setLoading(true);
    try {
      const uploadedMedia = await uploadListingMediaItems(media);
      await updateProduct(product._id, {
        userId: user.id,
        title: title.trim(),
        price: Number(price),
        description: description.trim(),
        category,
        phoneNumber: phoneNumber.trim(),
        media: uploadedMedia,
        condition,
      });
      toast.success("Listing updated");
      onUpdated?.();
      onOpenChange(false);
    } catch {
      toast.error("Could not update listing");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!user?.id || !isOwner) {
      toast.error("Only the listing owner can delete this product");
      return;
    }
    if (!confirm("Delete this listing permanently?")) return;
    setDeleting(true);
    try {
      await deleteProduct(product._id, user.id);
      toast.success("Listing deleted");
      onDeleted?.();
      onOpenChange(false);
    } catch {
      toast.error("Could not delete listing");
    } finally {
      setDeleting(false);
    }
  };

  if (!isOwner) return null;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[92vh] w-full max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-border bg-card p-5 shadow-xl">
          <div className="mb-4 flex items-center justify-between">
            <Dialog.Title className="text-lg font-extrabold">
              Edit listing
            </Dialog.Title>
            <Dialog.Close className="rounded-full p-1 hover:bg-muted">
              <X className="h-5 w-5" />
            </Dialog.Close>
          </div>

          <div className="space-y-3">
            <input
              className={inputClass}
              placeholder="Title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <input
              className={inputClass}
              placeholder="Price (KES)"
              value={price}
              onChange={(e) => setPrice(e.target.value.replace(/[^\d.]/g, ""))}
            />
            <input
              className={inputClass}
              placeholder="Phone"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
            />
            <textarea
              className={cn(inputClass, "min-h-[80px]")}
              placeholder="Description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <select
              className={inputClass}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="">Category</option>
              {LISTING_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <div className="flex gap-2">
              {(["used", "new"] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCondition(c)}
                  className={cn(
                    "rounded-full px-3 py-1.5 text-xs font-semibold capitalize",
                    condition === c
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted",
                  )}
                >
                  {c}
                </button>
              ))}
            </div>

            <div className="flex gap-2 overflow-x-auto">
              {media.map((item) => (
                <div key={item.uri} className="relative shrink-0">
                  {item.type === "video" ? (
                    <video
                      src={item.uri}
                      className="h-20 w-20 rounded-lg object-cover"
                      muted
                    />
                  ) : (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={item.uri}
                      alt=""
                      className="h-20 w-20 rounded-lg object-cover"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => removeMedia(item.uri)}
                    className="absolute right-0.5 top-0.5 rounded-full bg-black/60 p-0.5 text-white"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="gap-2"
              onClick={() => fileInputRef.current?.click()}
            >
              <ImagePlus className="h-4 w-4" />
              Add media
            </Button>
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
          </div>

          <div className="mt-5 flex flex-col gap-2">
            <Button
              className="w-full bg-[#4caf50] hover:bg-[#43a047]"
              disabled={loading}
              onClick={() => void handleSave()}
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                "Save changes"
              )}
            </Button>
            <Button
              variant="destructive"
              className="w-full gap-2"
              disabled={deleting}
              onClick={() => void handleDelete()}
            >
              <Trash2 className="h-4 w-4" />
              {deleting ? "Deleting…" : "Delete listing"}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

const inputClass =
  "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30";
